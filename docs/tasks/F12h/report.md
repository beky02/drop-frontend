# F12h report: the fourth combined re-review

## Review brief
- **What:** BACKLOG §1's rows from F12g's own through F66b, plus F70b, re-reviewed on main's code (c85ef115). Five
  reviewers ran in parallel (F12g's method):
  - money: F57, F57c and F66a's BLOCKERs first, then F57b, F58, F54;
  - live-clock: F57, F57c, F66a, F57b, F59, F54, F55, F66b;
  - security: F56, F58, F63, F64, F68, F61, F70, F70b, with the session's refresh, sign-in, logout channel and
    `safeLinkHref` as one system;
  - contract-keeper: F59, F64, F68, F66b;
  - quality: every row's guarding tests.
- **Method:** per original BLOCKER/MAJOR, a verdict (still holds / no longer applies / regressed), the file:line on
  today's code, and the guarding test.
- **Machine** (the PM, 4 Dec): reviewers read-only and light; no `pnpm verify` until the PM's smoke is done or the Mac is
  on AC.
- **BACKLOG §1:** the PM applies the closes and reopens listed below (lane mode).

## Every row (AC 1; verdicts on c85ef115; app paths under `apps/miniapp/src/`)

### live-clock (PASS: none regressed, nothing new above MINOR)
| row | finding | verdict | file:line | guarding test |
|---|---|---|---|---|
| F57 | M1 (money BLOCKER): the 201 marks stale; its order with the `you` | still holds (amounts: money's) | `features/live/use-bid.ts:322-330`; `lib/live.tsx:147-154`, `:276` | `room-bid.test.tsx:289`; `lib/live.test.tsx:493` |
| F57 | L1: a close from a resync's snapshot marks the lists once | still fixed | `lib/live.tsx:137-143`, `:213`, `:225-229` | `lib/live.test.tsx:462` |
| F57 | snapshot and `you` ordering | correct: each `sub` clears the held `you`; a `you` before its snapshot counts, else 1 s | `packages/live/src/client.ts:357-361`; `lib/live.tsx:217` | `lib/live.test.tsx:162`, `:176` |
| F57c | L1 (MAJOR): the waiting room's 1 s from the fresh snapshot, not the re-`sub` | still fixed; survived F66a, F66b, F70 | `features/wait/wait-screen.tsx:167-194` (`:180`, `:191`) | `wait-room.test.tsx:1132` |
| F57c | L2, L3, Q3 | still fixed | `wait-screen.tsx:158` | `wait-room.test.tsx:1156`, `:1166` |
| F66a | the tap latch (400 ms from Pay) | still holds (one-shot, cleared on unmount; m2 below) | `features/join/pay-tap.ts:7-19`; `features/join/joined-screen.tsx:79-87` | `detail-sheet-back.test.tsx:289`; `joined-screen.test.tsx` (480caf89) |
| F66a | L1 (follow-up): dim on a quiet socket | done by F66b | `wait-screen.tsx:651-654` | `wait-room.test.tsx:722` |
| F66a | L2, L3 | still fixed | — | `wait-room.test.tsx:738`; `detail-sheet-back.test.tsx:167` |
| F57b | L1 (MAJOR): a retry paused while hidden went on after a short return | still fixed (F66b's edits there only added `markDropsShownOtherwise`) | `lib/query-client.ts:21`, `:121-138`, `:145-151` | `query-client.test.ts:116` |
| F59 | L1 (MAJOR): an older server's gate postpone in the room | still fixed (`drop-state.ts` untouched since 862da23b) | `packages/live/src/drop-state.ts:333-341`, `:360-365`; `client.ts:451-469`; `lib/live.tsx:208-209`; `features/live/room-access.ts:19-26` | `client.test.ts:1906`; `drop-state.test.ts:233-236` |
| F54 | report's BLOCKER C1/L1/Q1 and MAJOR L2 (the smoke's postpone and cancel drops; §1 said "MINORs only") | still fixed (smoke only) | `e2e/live-backend.smoke.ts:1700-1760` | the smoke step at `:1706` (real backend; 43/43 on main, 4 Dec) |
| F54 | the `postponed` readers | nothing above MINOR | `wait-screen.tsx:661-662`; `drop-state.ts:333-342` | `client.test.ts:1906` |
| F55 | L1/Q2, L2, L3 | still fixed | `features/live/room-screen.tsx:279-295`, `:387-391` | `room.test.tsx:1162`, `:1169` |
| F55 | L4 (follow-up): "over" not held per deadline | still open, MINOR | `room-screen.tsx:291-295`, `:387` | none |
| F66b | Q1 (quality MAJOR): the sign-in tests' clock jump | still fixed (quality's caveat in its section) | `features/auth/login-screen.test.tsx:32-50`, `:218`, `:244`; `code-screen.test.tsx:50`, `:367` | those three tests |
| F66b | S1 (spec MAJOR): the claim screens' evidence | recorded (`docs/tasks/F66b/report.md:86`); not re-run (battery) | — | — |
| F66b | L1: `tightenTimers` | still fixed (m1 below) | `client.ts:343-355`, `:777-785`, `:821-834` | `client-hidden.test.ts:140`, `:116` |
| F66b | the hidden-page client (slow cadence, close after 30 s, no retries hidden) | still holds | `client.ts:757-760`, `:808-820`, `:568-569` | `client-hidden.test.ts:56`, `:72`, `:91` |
| F66b | C1/L6: `onLifecycle` on pause/resume, a repeat, while a sub waits | still fixed | `client.ts:446-449` | `client.test.ts:977`, `:1018` |
| F66b | the drop's lifetime and lifecycle marks | still holds | `packages/api/src/queries/drops.ts:74-77`; `lib/live.tsx:224`, `:321-327`; `lib/query-client.ts:92-107` | `lib/live.test.tsx:348`, `:365`; `query-client.test.ts:199-242` |

(money, security, contract and quality: pending)

## Findings (new, from this pass)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| m1 | live-clock | MINOR | `tightenTimers` re-arms the stale and replace timers from now: a slow-cadence stale timer due sooner is pushed out by up to ~3 s (`packages/live/src/client.ts:348-355`); Bid stays on ≤ 3 s longer after a return (6 s before F66b); the server refuses a stale tap | follow-up (§4; ties in with F62's frozen-WebView guard) |
| m2 | live-clock | MINOR | the tap latch's `doubleTapLeft()` uses the wall clock uncapped: a clock jump back keeps "Go to waiting room" off for the jump (`features/join/pay-tap.ts:18`) | follow-up (§4: `Math.min(DOUBLE_TAP_MS, …)` or `performance.now()`) |

## Automated gate
(pending)

## Acceptance criteria
(pending)

## For BACKLOG §1 (the PM applies)
(pending)

## Follow-ups (for the backlog)
(pending)
