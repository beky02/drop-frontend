# F05g — plan

Approved at the plan gate on 2026-11-23: D3 = the generic error (no new copy).

## Understanding
Contract 0.6.0–0.10.0 added five live-channel rules the client doesn't follow yet (spec R1–R5). Each one breaks the
room only against the real backend or under load: the feed's order, a loop on an unknown drop that ends in 1008, a
reconnect the contract forbids after 4409, a paused clock with no time, and a refetch stampede after a cancel. The
fix stays inside `packages/live` (fold, client, view) and two small app edges (the room's gate and the refetch in
`lib/live.tsx`). There's no new copy, no new screen and no API change.

## Doc conflicts and decisions
- **D1 (R1), feed order inside the client:** `fromSnapshot` sorts the rows by `seq`, newest first, and the fold keeps
  prepending. The held `snapshot.recentBids` is documented as newest first (the view's order, not the wire's). The
  room's `slice(0, FEED_ROWS)` stays as it is. Sorting by seq, not just reversing, means a server that sends either
  order is shown right.
- **D2 (R2, R3), a new view field:** `LiveDrop.stopped: "notFound" | "replaced" | null`. `notFound` is per drop.
  `replaced` (4409) is the whole client: no socket, no ticket, no backoff, and no retry on `online` or
  `visibilitychange`, until the app makes a new client.
- **D3 (R3), what the user sees after 4409:** the room's existing generic error (`GenericError`, existing copy). Its
  "Try again" reloads the page when online, the same pattern as `RoomOffline`, which is a user's tap, not an
  automatic reconnect. **Your call at the gate:** the alternative is new copy ("This drop is open somewhere else"),
  which needs am and en text and a copywriter. *(Gate: the generic error.)*
- **D4 (R2), what the user sees after NOT_FOUND:** the room's existing `RoomNotFound` (already shown for an id that
  isn't a UUID).
- **D5 (R4):** `remainingMs` while PAUSED uses `snapshot.pausedAt`, else the `paused` event's `serverTime` (as
  today). The clock capsule's `pausedAt` reads the same.
- **D6 (R5):** `refetchEnded` waits `Math.floor(random() * 2000)` ms (injectable `random`, as in the client). It's
  still once per drop, and the timer is cleared by `follow()` on a hand-over. The `onSnapshot` path (an end seen
  only in a snapshot) gets the same delay.
- **Assumption:** `TOO_MANY_SUBSCRIPTIONS` stays out of scope (the spec says why), and is logged.

## Design
- `packages/live/src/drop-state.ts`: `fromSnapshot` → `recentBids` sorted by seq descending (a copy; the message
  isn't mutated). `DropState.stopped` is not added here: it's a client concern.
- `packages/live/src/client.ts`:
  - `Channel.notFound`. On `error` `NOT_FOUND` for a followed drop: `awaiting = false`, clear its snapshot timer,
    set `notFound`, refresh. `subscribeChannel` skips a `notFound` channel (a new socket sends no `sub` for it).
    `TOO_MANY_SUBSCRIPTIONS` → `console.error` with the code only.
  - `replaced` flag. `onclose` with `event.code === 4409`: tear down, set `replaced`, refresh all, no `retry`.
    `connect`, `retry`, `retryNow` and `connectWhenAllowed` return at once while `replaced`.
  - `connectionOf` is unchanged; `stopped` goes into the view.
- `packages/live/src/view.ts`: `stopped` in `LiveDrop` and in `toView`'s sameness check; PAUSED uses `pausedAt`.
- `packages/live/src/testing/samples.ts`: snapshots oldest first (the contract's order). `demo.ts` and
  `apps/miniapp/src/lib/live-demo/align.ts` are checked for an order assumption.
- `apps/miniapp/src/features/live/live-room-screen.tsx`: `RoomGate` → `stopped === "notFound"` → `RoomNotFound`;
  `"replaced"` → the generic error with a reload "Try again". `clockOf`'s `pausedAt` →
  `snapshot.pausedAt ?? live.pause?.serverTime`.
- `apps/miniapp/src/lib/live.tsx`: `refetchEnded` delayed 0–2 s, timers kept in a map and cleared by `follow()`.
- No idempotency key, ETB amount, query key or i18n key is added or changed.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
| --- | --- | --- | --- | --- |
| C4/C5 | /drop/live | feed from an oldest-first snapshot | the fake WS script's snapshot | live-room-feed (existing, re-shot) |
| C7 | /drop/live | paused, from a snapshot with `pausedAt` | fake WS: PAUSED snapshot, no `paused` | live-room-paused-snapshot |
| — | /drop/live | not found from the socket | fake WS: `error` NOT_FOUND | live-room-not-found-socket |
| — | /drop/live | replaced (4409) | fake WS: close 4409 | live-room-replaced |

## Files
- `packages/live/src/drop-state.ts`: R1 sort.
- `packages/live/src/client.ts`: R2, R3.
- `packages/live/src/view.ts`: `stopped`, R4.
- `packages/live/src/testing/samples.ts`: oldest-first samples.
- `packages/live/src/testing/fake-live.ts`: only if a 4409 close or an `error` can't be sent today.
- `packages/live/src/{drop-state,client,view}.test.ts`: the AC tests.
- `apps/miniapp/src/features/live/live-room-screen.tsx`: the two states, the paused clock.
- `apps/miniapp/src/lib/live.tsx`: R5.
- `apps/miniapp/src/lib/live.test.tsx` (or the existing test of the refetch), `features/live/*.test.tsx`: app tests.
- `e2e/screens.spec.ts` / `e2e/live-room.ts`: the new states.
- `docs/tasks/F05g/*`, `docs/tasks/README.md`.

## Acceptance criteria → tests
| AC | test | proves |
| --- | --- | --- |
| 1 | drop-state.test: "R1: a snapshot's rows show newest first in either order, and later bids go on top" | sort plus fold |
| 1 | samples: an existing feed test still passes with oldest-first samples | samples match the wire |
| 2 | client.test: "R2: NOT_FOUND stops the sub for that drop: no resub, no replace, on this socket or the next" | no loop |
| 2 | live-room test: "R2: the socket's NOT_FOUND shows the not-found state" | screen |
| 3 | client.test: "R3: after 4409 no ticket and no socket, through backoff, online and visible" | no reconnect |
| 3 | live-room test: "R3: 4409 shows the generic error" | screen |
| 4 | view.test: "R4: a PAUSED snapshot with pausedAt is frozen at deadlineAt − pausedAt" | clock |
| 5 | live.test: "R5: cancelled refetches once after a random 0–2 s; a hand-over drops it" | jitter |
| 6 | `pnpm verify` | gate |

## Risks
- **Live/clock:** R3 stops all reconnects, and a wrong code check would freeze every room. The test sends 1000, 1006,
  1008, 1013 and 4401 and checks that each still reconnects. R4 is a frozen value only.
- **Money:** R5 delays the balance refetch after a refund by at most 2 s, and the screen already waits for it. No
  amount is shown from the event.
- **UI:** existing states only; no copy change.
- **Bundle:** a few lines.

## Out of scope
`TOO_MANY_SUBSCRIPTIONS` handling, re-`sub` after joining (F07), the A4b top-up gaps (F04e), new copy for 4409 unless
you choose it at the gate.

## Sub-tasks
None: about 200–300 lines across 5 rules, one area.
