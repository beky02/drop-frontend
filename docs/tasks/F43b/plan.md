# F43b plan: connection loss on the other live screens

auto-approved (chain + lane mode, lane B; the PM, 30 Nov 2026: "Run `/task F43b auto`"). Branch
`task/F43b-connection-screens` from local main e38d1bf. Lane A runs F43 (the live room) beside it.

## Understanding
F43 takes the live room's connection-loss scenarios; this task takes the other screens that follow a drop live: the
waiting room, Detail, Home's and Drops' live cards (with My drops' overdue rule) and You're in. Each is driven end to
end on the fake live server: the socket is cut (refused reconnects, a dropped connection, the device offline), the
server's state changes meanwhile (the socket's `sub` reply and the mock's REST db), and the screen must never show a
running clock, "started" or "ended" without the server's word, then catch up from the server's fresh answer.

## Doc conflicts and decisions
- **D1 A clock while cut off (AC 2; TDD §9):** the drop's live clock (Detail's stage, the cards) freezes at its last
  live value and dims while the connection isn't `live`; it ticks again on `live`. The room already does this.
- **D2 The waiting room's countdown to the start** keeps running while cut off: the spec's scenario 9 lets it reach
  0:00 as long as nothing claims the drop started (the start is the server's own time; the room decides once LIVE
  comes). No new UI (no design state exists for a reconnecting waiting room).
- **D3 A start moved during the outage (scenario 9, the lead):** the socket's snapshot carries the new `startAt` but no
  `postponedFromStartAt`, so the moved banner needs REST: the waiting room re-reads the drop when the socket's start
  differs from REST's (Detail's and You're in's rule); a stale read never pulls a move back (its D2).
- **D4 You're in (scenario 12, the lead):** LIVE/PAUSED → the room; still SCHEDULED → stays (the new time if moved);
  ended → Detail. It never goes to the waiting room by itself.
- **D5 Home's offline banner** is already proven (`e2e/home.spec.ts` home-offline, `e2e/drops.spec.ts` offline-banner);
  the card test adds the freeze and dim around a dropped socket, not the banner again.
- **D6 Staging:** today's controls only (`reply` before `drop`, `refuse`, `context.setOffline` with `drop()`, the mock
  db); no new fake-server control (lane A's files untouched). My drops' helper stays inside the spec file
  (`e2e/my-drops.ts` is neither lane's).
- **D7 The stale mini clock (found by `checkScreen`):** Your drops' mini card dimmed its stale clock with `opacity-60`,
  which fails AA at its size (about 3.4:1); it dims with the caption colour `text-3` instead (about 7:1 on white). The
  room's and the cards' ClockPanel keep their dim (indigo stays AA). First reached on a screen by this task.
- **D8 Who else the cards' freeze reaches:** `useCardClock` also feeds Me's outbid smart button, which already shows
  "–:––" for a stale value: it now does so while the socket is cut off too (TDD §9). No other change.
- **D9 The waiting room's re-read** fires only for a move a fresh snapshot carries (`moved` null): a `postponed` the socket
  heard shows the banner itself and reads nothing (F29b Q2, pinned by the existing unit test).
- **Asked of the PM (not blocking):** F43's `owns:` still covers these files on paper; `e2e/my-drops.ts` is unowned.

## Design
- `features/drops/live-clock.tsx` `useCardClock`: a live value only while `live.connection === "live"`; otherwise the
  remembered value, frozen and `stale` (the existing recall).
- `features/drop/detail-stage.tsx`: the stage's ClockPanel reads `live.remainingMs` at the moment the connection left
  `live` (held in state, set only on that change) while not live, so it shows the last value, dimmed; `null` (–:––) if
  never live.
- `features/wait/wait-screen.tsx`: re-read the drop (invalidate its query) when the socket's SCHEDULED snapshot has
  another `startAt` than REST's and no `postponed` was heard (D9), so the moved banner and REST's
  `postponedFromStartAt` arrive after an outage.
- Fixes only where a test goes red first; the rest pin today's behaviour (each proven red by breaking its rule).

## Screens and states
| frame | route or sheet | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Waiting | `/drop/wait` | cut off; start passes → room; start moved → banner + new time | `reply` + `refuse` + `drop`, the mock db | `conn-wait-moved-{en,am}` |
| V2Detail | `/drop` (live) | cut off → frozen, dimmed; start/pause/end during outage → fresh read | the same | `conn-detail-stale-{en,am}` |
| V2Home / Drops | `/`, `/drops` | cut off → cards frozen, dimmed; resume | the same | `conn-home-stale-{en,am}` |
| V2Joined | `/drop/joined` | the drop starts during the outage → the room | the same | — |
| My drops | `/me/drops` | overdue only by the live clock while live | the same | — |

## Files
- `e2e/connection-screens.spec.ts` (new): the scenarios 9–12.
- `e2e/{wait-room,detail,home}.ts`: helpers only, if a scenario needs one.
- `apps/miniapp/src/features/drops/live-clock.tsx`, `features/drop/detail-stage.tsx`, `features/wait/wait-screen.tsx`:
  the fixes the tests prove, with unit tests beside them where cheaper (`features/wait/wait-room.test.tsx`: the move a
  fresh snapshot carries).
- `e2e/detail.ts`: `openDetail` exported (the spec opens a live Detail with it).

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `connection-screens.spec.ts`: one test per scenario (9: start passes, start moved, 0:00 cut off; 10: stale clock frozen, a start/pause/end read fresh; 11: cards freeze and resume, My drops' overdue; 12: start during the outage) — red first where it guards a fix, else red with its rule broken |
| 2 | the frozen-clock assertions (Detail, cards) and "nothing claims started/ended" in 9 and 12 |
| 3 | the final `pnpm verify`; the panel (live-clock, quality, spec, design-match) |

## Risks
- Live: freezing must hand back to ticking on `live`; PAUSED keeps the pause's figure; My drops' own rule untouched.
- Flakiness: backoff timings with two lanes: `reply` before `drop`, poll rather than sleep, `refuse` ≤ 4 s, 45 s budgets.
- Offline emulation may not close an open WebSocket: pair `setOffline(true)` with `drop()`.

## Out of scope
The live room (F43); an outbid alert on other screens (the owner: "Bell and room only"); the real-backend version
(after B27c); speed work; `packages/live`'s rules; `packages/core-ts`; contract syncs; `apps/admin`.

## Sub-tasks
None.
