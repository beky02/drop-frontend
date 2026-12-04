# F68 plan: sync 0.13.36 + 0.13.37, the lost-answer refresh retry

auto-approved (chain + lane mode, lane B; the PM, 3 Dec 2026: "Run `/task F68 auto` now"). Branch
`task/F68-refresh-retry` from local main 043f507. The sync is committed (344037e: 0.13.35 → 0.13.37; the marks test
updated: B26c's `AdminPhase.kind` and the B25c/B26c pendings go, B21h's and B23f's stay). No project-lead scope in lane
mode (the PM keeps the board).

## Understanding
0.13.37 (B16g) lets a client retry a refresh whose answer was lost: once, at once, with the same token, within 30 s of
the server's rotation. Today (F05d, F63 D5) a lost answer spends the token: in a session the next 401 signs in again,
at launch the kept token is removed. Either way that costs a new SMS code on 3G. This task adds the contract's retry to
both paths, gives each refresh a 12 s timeout (well under the window), and teaches the mock the window so the path is
tested.

## Doc conflicts and decisions
- **D1 One helper for every refresh** (`refreshOnce` in `lib/session.ts`): `POST /auth/refresh` under `within(12 s)`.
  The answer is one of:
  - a new session;
  - a 2xx that may have used the token (no session, or the same token);
  - not used: the API's problem+json 429 `RATE_LIMITED`, or 503 `INTERNAL` with `Retry-After`;
  - refused: 401;
  - **lost**: no answer within 12 s (the request aborted, a late answer ignored: `within` races and aborts), a dropped
    connection, a 5xx without a problem body (a gateway's), or the API's own 500 `INTERNAL`;
  - any other answer.
- **D2 The retry** (`refreshWithRetry`): after a lost answer, once, with the same token, still under the cross-tab lock,
  keeping the retry's answer. "At once (once back online)": an offline device first waits for `online`, at most
  `refreshOnlineWaitMs` (10 s, inside the window), so the session's work stays bounded. A 429/503 with `Retry-After`
  on the retry isn't a second loss: it waits (`Retry-After`, at most 10 s each) and retries, at most twice. After that,
  or a second lost answer in a row, the answer is "lost".
- **D3 What a second loss means** (changed at implementation, to keep F05d's H2: a network blip never replaces the
  screen): in a session, the token stays spent and is never sent a third time; the request fails as the answer did
  (NETWORK for none, its own 401 after a 5xx), and the next 401, which proves the network is back, signs in again (the
  contract's "a second lost answer means log in again"). Still offline after the wait, the retry isn't sent and the
  first loss stands, the same way. At launch (`launchRefresh`), the token is removed and the user is signed out, as
  before. So the one change in behaviour is the one retry.
- **D4 Timeouts:** `SESSION_TIMING.refreshRequestMs` 12 s (the contract's 10–15 s) for `POST /auth/refresh`;
  `authRequestMs` (20 s) stays for telebirr and logout. `pending()` stays bounded: 12 s + 10 s (online) + 12 s, plus
  at most 2 × (a Retry-After ≤ 10 s + 12 s) = 78 s at worst, under the live client's 100 s.
- **D5 Logout inside the window** is a plain logout: nothing to change (the app sends its current token).
- **D6 The mock** (`packages/api/src/mocks/areas/auth`):
  - each rotation is recorded (when, the token it issued);
  - a used token sent again within 30 s, while its issued token is unused and no retry was taken, is the one retry:
    the issued token is replaced (reuse if presented later) and a fresh session answers;
  - every other second use is reuse (401, all revoked), as before;
  - `db.auth.loseRefreshAnswers` (a count) has the handler rotate, then drop the answer (a network error): the server
    used the token, the client never heard. Tests and e2e use it.
- **D7 F05d's tests** ("a refresh whose answer was lost is never sent again") describe the old rule: rewritten to the
  contract's (one retry), with the same scenarios.
- **D8 The smoke:** a lost-answer step with Playwright's `route.fetch()` (the server rotates) then `route.abort()` (the
  client hears nothing). It needs the running drop-backend to serve 0.13.37 (7f66344); if it doesn't, the retry is
  refused and the step says so.
- No copy, nothing a user sees (fewer sign-ins).

## Design
- `lib/session.ts`: `SESSION_TIMING.refreshRequestMs`, `refreshOnlineWaitMs`; `refreshOnce`, `refreshWithRetry`;
  `refreshWith` and `launchRefresh` use them.
- `packages/api/src/mocks/areas/auth/{store,handlers}.ts`: the rotations, the window, `loseRefreshAnswers`.
- Tests: `lib/session.test.ts` (AC 1's six and the review's), the mock's `handlers.test.ts`, `e2e/live-backend.smoke.ts`
  (D8). No mock-build e2e: its service worker answers before Playwright's `route` sees a request (report, Gaps).
- **After the panel:** a body that breaks off is a lost answer (C1); the Retry-After waits are the server's own via
  `rateLimitDelayMs` / `busyDelayMs`, never shorter, and one past their 10 s cap isn't waited: the API's 429 keeps the
  token (a used token is never limited), a 503 is a loss (C2/Q3/S2); a stop mid-retry returns the first loss (Q4,
  SEC1); the launch stops on a sign-in here or another login kept, revoking its pair (Q5/SEC2); the mock's
  `maxDurationS` is null (C3, outside the auth area: `mocks/areas/drops/fixtures.ts`).

## Screens and states
None.

## Files
- `apps/miniapp/src/lib/session.ts`, `session.test.ts`.
- `packages/api/src/mocks/areas/auth/{store,handlers,handlers.test}.ts`.
- `e2e/live-backend.smoke.ts` (outside `owns`: D8, the spec's AC 2); `lib/token-wait.test.tsx`,
  `features/topup/refresh-handover.test.tsx` (tests that lost one answer to spend a token now lose the retry too).
- `contracts/**`, the generated files, `scripts/sync-contracts.test.mjs` (the sync, done).
- `docs/tasks/F68/**`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `session.test.ts` "the lost-answer retry (0.13.37)": a lost answer then the retry's 200 stays signed in with the retry's tokens; then a 401 → signed out; then a 429 with Retry-After then a 200 → signed in, the wait respected; two losses → signed out; a late answer of the abandoned request ignored; two tabs one refresh at a time (the retry under the lock). Each red first |
| 2 | the smoke: F63's step passes; the new lost-answer step (D8) |
| 3 | `pnpm verify`; the panel: security (lead), contract-keeper, quality, spec |

## Risks
- **Security:** a token sent twice: only inside the contract's rule (once, same token, under the lock, a late answer
  ignored); the kept token stays out of storage while it is in flight; a second loss or a 401 signs in again.
- **Bounded work:** each step has its timeout; the online wait and the Retry-After waits are capped.
- **Staging before 0.13.37:** the retry gets 401 → signed out, as today.

## Out of scope
The admin app's create screen (F11).

## Sub-tasks
None.
