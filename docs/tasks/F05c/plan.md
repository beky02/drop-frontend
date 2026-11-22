# F05c — plan

**Plan gate (22 Nov 2026): approved** as written (G1–G3 below).

## Understanding
The live client's `close()` tears everything down, but it leaves two things. First, a ticket request already in
flight runs on: `connect()` keeps its AbortController local and only uses it for the 10 s timeout. The request may be
waiting in the session's `getToken` and go out after a sign-in; the server then issues a single-use ticket that the
generation check throws away. Second, a later `subscribe()` brings the client back, because nothing records that it
was closed. The mini-app now closes its client on every hand-over (F02d), so both cost a ticket and a 3G round trip.
This task makes the teardown abort the ticket request and makes `close()` final.

## Doc conflicts and decisions
**One conflict, missed at the plan gate** (this section first said "no conflict", and AC 3 said F05a's suites would
pass unchanged):
- F05a's `packages/live/README.md` says `close()` "isn't terminal (a later `subscribe` opens again)", and its test Q3
  asserts it. G2 reverses that.
- The rule served F05a's SEC2 plan: call `close()` on session changes and reuse the client. F05b D3 replaced that
  with rebuilding the client.
- **Asked on 22 Nov 2026 during Phase 2; the user chose the final close.** The README changes, AC 3 is amended, and Q3
  becomes two tests: the new rule, and the late-unsubscribe race after a release.

The contract's `POST /live/ticket` is unchanged. A ticket that is never requested costs nothing, and a
request aborted after it was sent may still have issued one, which expires unused (60 s). Decisions:

- **G1 — abort on every teardown of the attempt.** `connect()` keeps its controller in the client (`ticketAbort`).
  `teardownSocket()` aborts it. Every teardown calls it: `close()`, the last follower leaving (`shutDown`), hidden for
  30 s (`sleep`), and a replace. A teardown already invalidates the attempt (its generation), so aborting changes
  nothing a test of behaviour can see except the request itself. The 10 s timeout keeps its own abort, as now.
- **G2 — `close()` is final.** A `closed` flag is set by `close()`. After it:
  - `subscribe()` returns a no-op stop, without a channel, window listeners or a connect;
  - `view()` returns the idle view (the same object per drop);
  - nothing fires.
  - A rebuilt client is the way to follow again, which is what the mini-app's live store does.
- **G3 — no change to the mini-app.** `useLiveDrop` already resubscribes when the provider's client changes. A late
  subscribe that reaches the old client is now a no-op, and the new client's subscribe is the one that connects.

## Design
- **`packages/live/src/client.ts`:**
  - `let ticketAbort: AbortController | null` and `let closed = false`.
  - `connect()`: `ticketAbort = abort`, cleared in `finally` if it is still this attempt's.
  - `teardownSocket()`: `ticketAbort?.abort(); ticketAbort = null`.
  - `subscribe`: `if (closed) return () => {}`.
  - `view`: unchanged path (`channels` is empty after close, so it is the idle view).
  - `close()`: sets `closed` first, then runs the current teardown, which is already harmless a second time.
  - `connect()`: the 10 s timer is cleared with the abort, because an abort doesn't end a wait for the token (review
    P1, L2).
  - `refresh`: stops calling listeners once one of them closed the client (review L1, S2, Q3).
  - Followers aren't told of a `close()`: the caller provides the replacement client in the same task (review Q1, L4).
  - `schedulePhase`: `if (closed) return`. A `close()` from inside a callback or listener returns into the frame
    handler, which would otherwise arm the phase timer again (found in Phase 2).
  - The interface doc for `close()` and `subscribe()` says it.
- **`packages/live/README.md`:** the client's lifecycle.
- **No UI, copy, money, clock maths, contract or mini-app changes.**

## Screens and states
None.

## Files
| File | Why |
| --- | --- |
| `packages/live/src/client.ts` | G1, G2 |
| `packages/live/src/client.test.ts` | AC 1, AC 2 (Node, fake timers, a held ticket endpoint); Q3 rewritten as two tests (the conflict above) |
| `packages/live/src/react.test.tsx` | AC 2 under `useLiveDrop` and the window listeners (jsdom) |
| `packages/live/README.md` | the lifecycle rule |
| `apps/miniapp/src/lib/live.test.tsx` | a test only (review L5): a hand-over during a ticket request |
| `docs/tasks/F05b/spec.md`, `docs/tasks/F05/report.md` | mark the old close-and-reuse advice superseded (review S3, S5) |
| `docs/tasks/F12/spec.md` | the deployment and device checks from the review (P3, P4) |
| `docs/tasks/F05c/*`, `docs/tasks/README.md`, `docs/tasks/F02d/report.md` and `docs/tasks/F02e/report.md` (their follow-up rows) | the task's files and status |

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `client.test.ts` › "close() aborts a ticket request in flight: no socket, no retry, no onTicketError (F05c)" | the slow-ticket endpoint sees its request's signal aborted; timers run on; nothing more |
| 1 | `client.test.ts` › "close() while the ticket request waits for its token: nothing goes out (F05c)" | `getToken` held, then released after close; every request that reached `fetch` was already aborted |
| 1 | `client.test.ts` › "the last follower leaving aborts the ticket request in flight (F05c)" | the linger ends mid-request |
| 2 | `client.test.ts` › "a closed client stays closed: subscribe opens nothing, its stop is safe, view is idle (F05c)" | no ticket request, no socket, the same idle view |
| 2 | `react.test.tsx` › "useLiveDrop on a closed client opens nothing and adds no window listeners (F05c)" | `window.addEventListener` spy; no ticket, no socket |
| 1 | `client.test.ts` › "an outdated attempt ending doesn't lose the current one's abort (F05c)" | two attempts waiting for their token; the first ends; close still aborts the second |
| 2 | `client.test.ts` › "close() from inside onSnapshot or a listener: no timer left, no later listener called (F05c)" | in-memory tickets; the timer count is 0 |
| 1 | `client.test.ts` › "a token wait that fails after close() is reported to nobody (F05c)" | the outdated-attempt check |
| 1 | `react.test.tsx` › "hidden for 30 s during a ticket request aborts it; visible again asks for a new one (F05c)" | the `sleep` teardown |
| 1 | `apps/miniapp/src/lib/live.test.tsx` › "AppLiveProvider: a hand-over during a ticket request aborts it; the new client opens the only socket (F05c)" | the task's case, through the mini-app's store |
| 2 | `react.test.tsx` › "close() removes the window listeners a followed client added (F05c)" | the three listeners |
| 2, 3 | `client.test.ts` › "Q3: a late unsubscribe after close() is harmless, and the closed client doesn't come back (F05c)"; "Q3: a late unsubscribe can't take down a drop followed again after its channel was released" | the amended rule; the old test's race coverage |
| 3 | the existing `client.test.ts`, `react.test.tsx`, `e2e/fake-live-server.test.ts` and the mini-app's `live.test.tsx` / `identity.test.tsx` | unchanged and passing, Q3 excepted |
| 4 | `pnpm verify` | the gate |

## Risks
- **Live:** aborting a request whose attempt is still current would strand the client. Only a teardown aborts, and
  a teardown always moves the generation on, so the aborted attempt is already outdated.
  - The Q1/L2 test ("leaving and coming back while a ticket request is in flight still connects") guards the case
    where a follower comes back mid-request.
- **Bundle:** a few bytes.

## Out of scope
The mini-app's live store; the 0.6.0 contract sync (ticket errors, close codes); the session.

## Sub-tasks
None (≈ 150 lines).

## Steps
1. Tests for AC 1 and AC 2 (red).
2. G1 and G2 in `client.ts` (green), README.
3. Self-review, `pnpm verify`, review panel, report.
