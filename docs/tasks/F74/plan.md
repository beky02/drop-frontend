# F74 plan: F12i's minors outside the live client

auto-approved (chain + lane mode, lane B; the PM, 5 Dec 2026: "start F74 … /task F74 auto on its own branch from main").
Branch `task/F74-f12i-minors` from local main 23ce5bc0. No project-lead scope in lane mode. Lean checks on battery; the
final verify on AC, after F75b's (the PM's order).

## Understanding
F12i's re-review left minor findings outside the live client. This task fixes the session's three (a sign-in replacing
another tab's kept login without ending it, `restore()` not checking logins logged out elsewhere, the lost-answer resend
bound not re-checked after its sleep), the release check's loopback spellings, a missing test for the tap latch's cap,
a duplicated test helper and two literal storage keys. N2, N4/Q2 and N3 sit in F75b's files and wait for F75b to merge.

## Doc conflicts and decisions
- **D1 SEC-M1: revoke** (the PM's preference). A sign-in from a tab with no session of its own, while another login is
  kept on this phone, ends that login as a sign-in that replaces its own session does: `POST /auth/logout` with the kept
  refresh token (one call, F70's path) and the channel's `logout` for that login (its tabs sign out now, SEC-N1's way).
  Under the cross-tab lock, as every sign-in is. This changes F63 D3's pinned behaviour on purpose: the test "another
  login's tab stays signed in" becomes "… ends that login".
- **D2 SEC-M2/Q6:** `restore()` refuses a copy whose login another tab logged out of while this page lived (the
  `loggedOut` set, as `launchRefresh` already does); `signOut`'s local variable renamed so it no longer shadows the set.
- **D3 SEC-M3:** after the resend's sleep, the 28 s bound is checked again on the monotonic clock: a backgrounded WebView
  whose timer ran late doesn't resend past it (the first loss stands: "lost", as today when the bound is hit).
- **D4 SEC-M4:** `resolveApiBase` refuses, in a release build, an `https:` base whose parsed hostname is this machine:
  `localhost` and `*.localhost`, all of 127/8 (the URL parser already turns `127.1`, `2130706433`, `0x7f000001` into
  dotted form), `0.0.0.0`, `[::1]`, `[::]`, `[::ffff:7f…]`. A dev or smoke build keeps its plain-http rule.
- **D5 N1:** a test that the latch never holds more than 400 ms even if the monotonic clock reads earlier than the tap.
- **D6 Q7:** one `longTimers()` in `apps/miniapp/src/test/long-timers.ts` with its self-test, imported by the two auth tests.
- **D7 Q4:** `e2e/connection-room.spec.ts` and the smoke read `SESSION_STORAGE_KEY` from the app's module.
- **D8 After F75b merges** (its files): N2 and N4/Q2 (`features/drop/detail-sheet-back.test.tsx`), N3 (`wallet.ts`'s
  comment). The branch merges main in first; until then they wait.

## Design
No contract change, no copy, no screen. Session: `signIn` reads the kept slot when this tab holds no session; `restore`
checks `loggedOut`; `refreshWithRetry` checks the bound after `sleep`. Release check: `isThisMachine(hostname)`.

## Screens and states
None.

## Files
- `docs/tasks/F74/{plan,report,spec}.md`.
- `apps/miniapp/src/lib/session.ts`, `session.test.ts`: D1–D3, Q5's title.
- `scripts/api-mode.mjs`, `scripts/api-mode.test.mjs`: D4.
- `apps/miniapp/src/features/join/pay-tap.test.ts`: D5.
- `apps/miniapp/src/test/long-timers.ts` (+ `long-timers.test.ts`), `features/auth/{code,login}-screen.test.tsx`: D6.
- `e2e/connection-room.spec.ts`, `e2e/live-backend.smoke.ts`: D7; and (review Q1, outside `owns`, nobody's lane) `e2e/live-build.spec.ts`, `e2e/pages.lowend.ts`, `e2e/session.spec.ts`.
- After F75b: `features/drop/detail-sheet-back.test.tsx`, `packages/api/src/queries/wallet.ts` (comment): D8.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 SEC-M1 | session.test "a sign-in from a tab with no session ends the kept login: its token revoked, its tabs signed out (F74, SEC-M1)" | red on main (no logout, the other tab stays) |
| 1 SEC-M2 | session.test "a reload refuses a login logged out in another tab before its copy is restored (F74, SEC-M2)" | red on main |
| 1 SEC-M3 | session.test "a resend whose wait ran past the 28 s bound isn't sent (F74, SEC-M3)" | red on main |
| 1 Q5 | session.test's title (< 30 s) | — |
| 1 SEC-M4 | api-mode.test "a release build refuses every spelling of this machine" | red on main |
| 1 N1 | pay-tap.test "never more than the window, even if the clock reads earlier than the tap" | red without the cap |
| 1 Q7, Q4 | the shared helper's self-test; the e2e keys | — |
| 2 | no other behaviour: the existing suites | — |
| 3 | `pnpm verify` on AC; the smoke (the session) | — |

## Risks
Security: D1 ends another login on this phone (intended: one login kept per phone, F63 D3), only under the lock and only
with the kept slot's own token. D4 can only refuse more release bases. Money: tests and a comment only.

## Out of scope
The live client's minors (F76); N3 (contract): answered, no request.

## Sub-tasks
None.
