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
| final verify, attempt 1 | `pnpm verify` (main 4e946abb merged in) | FAIL at typecheck: a stale `.next/types/validator.ts` from F61's build in the same worktree named `app/legal/*` (not on this branch). The generated folder was removed; no code change |
| final verify, attempt 2 | `pnpm verify` | **PASS** (22:47–22:59): 30/30 turbo tasks; unit miniapp 2,066, api 1,741, ui 499, live 240, core-ts 179, practice 137; e2e 1,005 + 2 passed, none flaky; `/drop/live` 287.78 kB (limit 290) |
| smoke | `DROP_PORT_BASE=4173 caffeinate -i pnpm smoke`, both seeds and two admins' tokens, drop-backend main a998ca8 (0.13.37, the API reloaded after B16g) | **PASS** (23:00–23:07): 42 passed, 1 skipped (F32b: no seeded award on the `/winners` pages it reads, a known dev-data quirk, not a refresh path). F63 ✓ and **F68 ✓**: "the lost answer's retry signed the launch in with the same token; the run's tokens rotated" |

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
| "a lost answer, then a 429 with Retry-After on the retry: the server's wait, never less…" (review S1, Q2) | a fixed 1 s wait: the third send at 1 s under a Retry-After of 3 |
| "…a Retry-After longer than the app waits (30 s) on the retry: never resent early; the API's 429 / a 503" (C2) | resent at once past the cap: a third send; a 429 counted as a loss: the token not kept |
| "a body that breaks off after the headers (a dropped connection) is a lost answer…" (C1) | a broken body read as spent: no retry |
| "offline at the loss: the retry waits for the device…", "offline through the whole wait…" (Q1) | no online wait: the retry sent at once, while offline |
| "a logout while the retry waits for the device: no retry is sent" (Q1, SEC3) | no stop after the wait: the retry sent after the logout |
| "a logout while the retry is out: its new pair is never adopted, its refresh token revoked" (Q1, SEC3) | the late pair not revoked |
| "a launch's retry while another tab's login gets kept…" (SEC2) | the other login not checked: the launch adopted its old login |
| "the retry always lands inside the server's 30 s window…" (SEC4) | the online wait at 20 s |

## Self-review
- **Server is right / money / clock / copy:** untouched.
- **Security:** the same token goes out a second time only after a lost answer, once, under the lock. A late answer
  is never read: `within` aborts the request and the race ends. The kept token stays out of storage from the first
  send until a new pair is adopted. A 401 or a second loss never keeps a session alive on that token.
- **Bounded:** 12 s + 10 s (online) + 12 s, plus at most 2 × (Retry-After ≤ 10 s + 12 s) = 78 s at worst: under the
  live client's 100 s (corrected after the panel: each resend has its own 12 s).
- **Async tests:** each runs to the answer it asserts; the late-answer test releases the held request and waits.
- **Docs:** plan D3 updated at implementation (F05d's rule kept after a second loss).

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `session.test.ts` "the lost-answer refresh retry (0.13.37, B16g; F68)": the retry's 200 keeps the session with its tokens; a 401 after a loss signs out; a 429 with Retry-After then a 200 signs in after the wait; two losses sign out; a late answer is ignored; two tabs send one refresh at a time. Each seen red (Tests proven) |
| 2 | PASS | the smoke on drop-backend 0.13.37: F63's step ✓ and the new F68 lost-answer step ✓ (`route.fetch()` reaches the server, which rotates; the answer is aborted; the one retry with the same token signs the launch in) |
| 3 | PASS | `pnpm verify` green (attempt 2); no BLOCKER or MAJOR open (the panel's findings fixed, table below); reviewers security (lead), contract-keeper, quality, spec |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality (spec S3, security SEC3) | MAJOR | the online wait and a logout or sign-in mid-retry had no test | fixed: four tests (offline then online, offline throughout, a logout during the wait, a logout while the retry is out) |
| S1 | spec (quality Q2) | MAJOR | the 429 test's Retry-After (1) equalled the code's fallback: it couldn't tell the server's wait from none | fixed: Retry-After 3 on fake timers, no send at 2,999 ms, one at 3,000 ms |
| C2 | contract-keeper (quality Q3, spec S2) | MINOR | a Retry-After past 10 s was cut short and resent early; after two waits a 429 became a loss | fixed: the app's `rateLimitDelayMs` / `busyDelayMs`, never shorter; past the cap not waited: the API's 429 keeps the token, a 503 is a loss |
| C1 | contract-keeper | MINOR | a body that broke off while read counted as spent, not lost | fixed: only a body that isn't JSON (SyntaxError) is spent; test |
| SEC1 | security (quality Q4) | MINOR | a stop mid-loop returned "not used" after a loss | fixed: returns the first loss |
| SEC2 | security (quality Q5) | MINOR | the launch adopted its retry's pair without checking a sign-in meanwhile (widened to 78 s) | fixed: stops and revokes on a sign-in here or another login kept; test |
| SEC4 | security | MINOR | nothing ties the timeouts to the server's 30 s window | fixed: a test that the timeout plus the online wait stay under 30 s |
| C3 | contract-keeper | MINOR | the mock still served `maxDurationS` 10800 (0.13.36: always null) | fixed (`mocks/areas/drops/fixtures.ts`) |
| Q6 | quality | MINOR | the docstrings and two test titles still said "never sent again" | fixed |
| S4 | spec | MINOR | the plan listed an e2e that wasn't written; the bound understated (78 s) | fixed (plan, report) |
| Q7 | quality | MINOR | the parameterised test picks the retried cases by name | kept: a renamed case fails loudly (quality's own note) |
| S5 | spec | MINOR | README's F68 row says `todo` | the PM's table in lane mode |

Notes: a first-send 429/503 in a session is still not resent before the next 401 (F05d, unchanged); the smoke's token
comparison no longer prints them on a failure.

## Smoke
**Relevant**: F68 touches the session's refresh and a contract sync (the owner's rule, 3 Dec 2026: the drop-backend
smoke only for real-server paths). Run on AC power on 3 Dec 2026, 23:00–23:07: 42 passed, 1 skipped (F32b, dev data).
The two seeds left DR-STMY7 (postponed by F54 to 20:50 UTC, 23:50 EAT); DR-NFG52 was cancelled by F12e's step.

## Gaps
- No mock-build e2e for the lost answer: the mock build's service worker answers before Playwright's `route` sees a
  request. The unit tests and the real-backend smoke step cover it.

## Contract requests
None.

## Follow-ups (for the PM)
