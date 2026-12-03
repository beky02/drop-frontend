# F68 report: sync 0.13.36 + 0.13.37, the lost-answer refresh retry

## Review brief
- **Sync** (344037e): contracts 0.13.35 → 0.13.37. B26c/B25c's admin-create changes (nothing in the mini-app reads
  them) and B16g's retry rule. The marks test is updated: `AdminPhase.kind` and the B25c/B26c pendings are gone; B21h's
  and B23f's stay.
- **The retry** (`apps/miniapp/src/lib/session.ts`):
  - `refreshOnce` sends `POST /auth/refresh` within `refreshRequestMs` (12 s): on no answer the request is aborted and
    a late answer is never read (`within`). It reads each answer as the contract does: a new pair; spent; not used
    (the API's 429, or 503 with Retry-After); refused (401); or **lost** (no answer, a dropped connection, a gateway's
    5xx, the API's 500 INTERNAL).
  - `refreshWithRetry`: after a lost answer, one retry with the same token, still under the caller's lock (the Web
    Lock in phase 1). It is sent back online, waiting at most 10 s for that, and its answer is kept. A 429/503 with
    Retry-After on it waits (≤ 10 s) and retries, at most twice.
  - Both the in-session refresh (`refreshWith`) and the launch (`launchRefresh`) use it.
  - **A second loss keeps F05d's rule:** the token stays spent and is never sent a third time; the next 401 signs in
    again; the launch signs out (plan D3).
- **The mock** (`packages/api/src/mocks/areas/auth`):
  - rotations are recorded;
  - the one retry is accepted within 30 s while the issued token is unused (the first issued token is then
    replaced); any other second use is reuse;
  - `db.auth.loseRefreshAnswers` rotates, then drops the answer.
- **Tests:**
  - `session.test.ts`: AC 1's seven; the old one-loss tests now lose the retry too, which keeps their intent;
  - `token-wait.test.tsx`: the timings at 12 s;
  - `refresh-handover.test.tsx`: `spend()` loses twice;
  - the mock's window tests;
  - the smoke's F68 step (`route.fetch()` then `abort()`).
- **Risk (security):**
  - a token sent twice, within the contract's rule only;
  - the kept token out of storage while in flight;
  - the late answer ignored;
  - the lock held across the retry;
  - `pending()` stays bounded.
- **Outside `owns`:** `e2e/live-backend.smoke.ts` (AC 2's step), `lib/token-wait.test.tsx`,
  `features/topup/refresh-handover.test.tsx` (tests only).

## Automated gate
| check | command | result |
|---|---|---|
| contract | `pnpm contract:sync --check` | PASS: 0.13.37, no drift |
| lean gate, attempt 1 | `pnpm check`, build, size, mock build, e2e auth, session, welcome, api-calls, shell, me | FAIL: the mock's reuse test sent the first token again inside 30 s (now the one retry): it uses the issued token first |
| lean gate, attempt 2 | the same | **PASS**: unit miniapp 2,028, api 1,741, root 385; e2e 151 passed, none flaky; the largest route `/drop/live` 287.56 kB (F57c: 287.31 kB) |

## Tests proven
| test | broken to see it fail |
|---|---|
| "a lost answer, then the retry's 200: still signed in, with the retry's tokens" | no retry: the request failed NETWORK |
| "a lost answer, then a 401 on the retry: signed out (sign in again)" | a 401 kept the session (`refused` → null) |
| "a lost answer, then a 429 with Retry-After on the retry, then a 200: … the wait respected" | no wait: the third send under 1 s after the second |
| "two lost answers in a row: the token spent, never sent a third time; the next 401 signs out" | a third send after the second loss |
| "no answer within refreshRequestMs: the request aborted, the retry's pair kept, the late answer never read" | the request's signal not passed: the abandoned request reached the server when released |
| "a launch's lost answer, then the retry's 200: signed in, the retry's token kept" | no retry; the launch outside the lock |
| "two tabs still send one refresh at a time: the second waits through the first's retry…" | the launch outside the lock: B sent nothing (the kept slot empty while A's ran) |
| the mock's "a used token again within 30 s… a fresh pair; the replaced token is then reuse" (and the second retry, the lost answer) | the window branch disabled: 401s |

## Self-review
- **Server is right / money / clock / copy:** untouched.
- **Security:** the same token goes out a second time only after a lost answer, once, under the lock. A late answer
  is never read: `within` aborts the request and the race ends. The kept token stays out of storage from the first
  send until a new pair is adopted. A 401 or a second loss never keeps a session alive on that token.
- **Bounded:** `refreshRequestMs` 12 s × 2, plus an online wait of 10 s, plus at most 2 × 10 s Retry-After: under the
  live client's 100 s.
- **Async tests:** each runs to the answer it asserts; the late-answer test releases the held request and waits.
- **Docs:** plan D3 updated at implementation (F05d's rule kept after a second loss).

## Acceptance criteria
(filled at the end)

## Review findings
(filled after the panel)

## Gaps
- No mock-build e2e for the lost answer: the mock build's service worker answers before Playwright's `route` sees a
  request. The unit tests and the real-backend smoke step cover it.
- The smoke waits for AC power (the PM).

## Contract requests
None.

## Follow-ups (for the PM)
