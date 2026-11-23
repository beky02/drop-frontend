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
