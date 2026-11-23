# F05g — The live rules contract 0.6.0–0.10.0 added — report

## Review brief
- **What changed.**
  - Fold: `packages/live/src/drop-state.ts` `fromSnapshot` sorts `recentBids` newest first (R1).
  - Client: `packages/live/src/client.ts` handles `error`. NOT_FOUND sets `Channel.notFound`: no `sub` again, and the
    snapshot timer is cleared (R2). TOO_MANY_SUBSCRIPTIONS is logged. Close 4409 sets `replaced`, and `connect()`
    refuses from then on (R3).
  - View: `packages/live/src/view.ts` gets `LiveDrop.stopped`, and the paused clock reads `snapshot.pausedAt` first
    (`pausedAtOf`, R4).
  - App: `live-room-screen.tsx` shows `RoomNotFound` / `RoomReplaced` (the generic error) and gives the clock
    capsule `pausedAt`. `lib/live.tsx` delays the cancel/postpone refetch 0–2 s; a hand-over clears the timers (R5).
  - Test infrastructure: samples are oldest first, and `drop(code)` and `error` replies work in both fakes.
- **Where the risk is.**
  - R3 stops every reconnect; a wrong code check would freeze every room. Each other close code is tested to still
    reconnect.
  - R1 changes the order the fold holds: every reader of `recentBids` assumes newest first (the room, `align.ts`
    sorts on its own).
  - R5 moves a refund's balance refetch by up to 2 s.
- **The user's decisions (plan gate, 23 Nov 2026):** after 4409 the room shows the generic error (no new copy).
- **Not done on purpose:** TOO_MANY_SUBSCRIPTIONS handling beyond a log; re-`sub` after joining (F07); the A4b
  top-up gaps (F04e).

## Self-review
- Server is right: nothing optimistic added; a stopped drop shows a state, never a guess.
- Money: no amount, key or write touched; R5 delays an invalidation only (never a patch).
- Clock: R4 goes through core-ts `remainingMs` with the server's pause time; no new timer in a component.
- Idempotency: untouched.
- New values: `stopped` is read only by `RoomGate`; `pausedAt` by `view.remainingMs` and `clockOf`.
- Async tests: each waits on the fake's answer (`run(50)`) before asserting; the "nothing happens" tests run 30–120 s.
- Static export, boundaries, privacy: no change.
- Copy: no new strings (existing `detail.notFound`, `common.errorTitle`).
- Docs: plan Files list matches the diff, plus `index.ts` (exports `Stopped`, `ChannelError`), `scripts.ts`,
  `fake-live.ts`, `fake-live-server.ts`, `e2e/live.ts` (the test fakes) and `test/live-room.tsx`.

## Tests proven
Each fix broken once by `scratchpad/mutate.py` (restored after each): all 12 red.
| Test | What was broken |
| --- | --- |
| R1: a snapshot's rows show newest first in either order… | the sort removed |
| R2: NOT_FOUND stops the sub for that drop… | the `notFound` skip in `subscribeChannel`; the snapshot timer left running |
| R2: the socket's NOT_FOUND shows the room's not-found state | the gate's `notFound` line removed |
| R3: after close 4409 no ticket and no socket… | the `connect()` guard removed; the code check on 4401 instead |
| R3: after close 4409 neither online nor the page coming back reconnects | the `connect()` guard removed |
| R3: close 4409 shows the generic error… | the gate's `replaced` line removed |
| R4: a PAUSED snapshot with pausedAt is frozen… (view) | `pausedAt` not read |
| R4: a PAUSED snapshot with pausedAt shows the time left… (room) | the capsule's `pausedAt` from the event only |
| R5: a cancel refetches once after a random 0–2 s… | no delay; the hand-over not clearing the timers |

Two first-draft guards (`retry`, `retryNow`) stayed green when removed: they were redundant with `connect()`'s and
were deleted (`26e23f7`).

## Review findings
One pass on `51917d7` by spec-verifier, quality-reviewer, live-clock-reviewer, contract-keeper, a11y-i18n and
perf-budget. design-match was not run: there is no new screen, only existing states reused (`RoomNotFound`, the generic
error, the paused capsule). Fixes are in `deeee13`; each is proven by its test failing without it. **No re-review**
(the user's rule: one pass, fixes proven red then green).

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| S1 (= Q1, L1, C1) | spec-verifier (also quality, live-clock, contract) | BLOCKER | the fold kept a snapshot's `pausedAt` after `resumed`, so a second pause froze at the first pause's time (2:17 shown, 0:32 right) | fixed: every lifecycle event clears `pausedAt`, `paused` sets its own; test "R4: after a resume, a second pause freezes at its own time…" red without the fold change |
| A1 | a11y-i18n | MAJOR | after 4409 the room unmounts under the user's focus; nothing is read | fixed: `GenericError focusTitle`; the R3 room test asserts focus on the title, red without it |
| S2 | spec-verifier | MAJOR | "Try again starts over" untested | fixed: the reload goes through `lib/reload.ts` (jsdom's `location.reload` can't be stubbed); the R3 room test taps offline (no reload) and online (one reload), red without the call |
| A2 | a11y-i18n | MINOR | not-found replaces the loading screen silently | fixed: `RoomNotFound focusTitle` from the socket path; R2 room test, red without it |
| C2 (= Q5) | contract-keeper, quality | MINOR | the e2e fake accepted close codes it turns into a 1006 cut | fixed: the control takes 3000–4999 only |
| L4 (= Q3) | live-clock, quality | MINOR | `samePause` comment stale since 0.6.0 | fixed |
| Q2 | quality | MINOR | the pause-time rule is written in the view and in `clockOf` | follow-up: the fold now owns `pausedAt`, so both readers agree; folding them into one is a later clean-up |
| L2 | live-clock | MINOR | a 4409/NOT_FOUND while a bid is in flight replaces the room before its 201/409 toast | follow-up: honour F06b's `hold` before the stopped screens, with a test |
| L3 | live-clock | MINOR | a client whose only drop is not-found keeps its socket and pings | follow-up |
| C3 | contract-keeper | MINOR | not-found is per channel: revisiting the same unknown drop asks again (user-driven, ends in 1008 after 5) | follow-up |
| Q4 | quality | MINOR | after 4409 the view's `connection` reads `connecting`; one inert backoff timer is armed | follow-up: document `connection` as meaningless once `stopped` is set |
| Q6 | quality | MINOR | TOO_MANY_SUBSCRIPTIONS still replaces the socket at 5 s and asks again | follow-up (out of scope by spec) |
| Q7, S3 | quality, spec-verifier | MINOR | the R5 test runs two scenarios in one `it`; postponed and snapshot-only ends aren't timed | follow-up |
| A3 | a11y-i18n | MINOR | offline, "Try again" after 4409 gives no feedback | follow-up (same as `RoomOffline`) |
| C4 | contract-keeper | MINOR | drop-backend is on 0.10.1 (wording only) | follow-up: its own sync PR |
| P1–P3 | perf-budget | MINOR | sort per snapshot, `stopped` sameness, timers: negligible | no change needed |

Notes: after 4409, "Try again" reloads and may close the user's other connection in turn (two screens taking turns);
that is the contract's rule for more than 5 connections. A hand-over after 4409 builds a new client, which connects:
a user action (sign-in), not an automatic retry.
