# F59 plan: sync 0.13.33 + 0.13.34, no funding gate

auto-approved (chain mode, lane A; the PM, 3 Dec 2026: "Run `/task F59 auto`"; contract syncs from drop-backend's main
have the owner's standing approval). Branch `task/F59-sync-0-13-34` from local main 4502bd2a. Written after the sync's
own commit (02ebbb71), which came first so the fallout could be read off the compiler; the plan covers the rest.

## Understanding
drop-backend removed the funding gate (B25a, 0.13.34): a drop starts at its time whatever its registrations, only a
cancel refunds, and every WS `postponed` is an admin's move that requires a new start (`startAt`,
`postponedFromStartAt`). The mini-app stops reading a `postponed` without a start as "the drop ended, refunded": a
postpone always moves the countdown and ends nothing. Drops the gate postponed before (staging has several) still read
POSTPONED from REST and must keep rendering as today: the result's cancel view with its refund, Detail, and on My drops
as a cancel with what came back (not "lost"). 0.13.33 (B29, admin products) changes nothing the mini-app reads.

## Doc conflicts and decisions
- **D1 An older server's gate postpone is ignored (not an end):** staging runs the gate until the owner redeploys B25a
  there; such a message (no `startAt`) isn't 0.13.34's, so `drop-state` ignores it (never an end, never a start the
  drop hasn't got); REST still says POSTPONED on the next read. Owner's call noted for the PM: merging before staging
  runs 0.13.34 means a gate-postponed drop on staging keeps its countdown until a read.
- **D2 Old POSTPONED drops:** status-based routes stay (the room and the waiting room send them to Detail / the result;
  the result's cancel view with its refund, the owner 28 Nov). My drops read them as `lost`; now as a cancel with what
  came back (the same rule as the result), a money-truth fix in a reader the spec lists.
- **D3 "The results list" (AC 2):** no V2 screen reads `GET /drops?status=results` (V1's Home tabs did; Winners lists
  won drops only): nothing to test there.
- **D4 Copy:** no i18n key belongs to the gate's stop, and none promises a postpone or refund for too few players (the
  lead checked money-copy §8 and the messages): no copy change. ADR-019's note on the gate at the start is history (a
  report note, not an ADR edit). The PRD's "no one is charged" (§9) went with the gate: drift for the owner.
- **D5 Owns (the lead):** `packages/live/src/**`, `implemented.gen.ts` (generated), `lib/live.tsx`'s one line and its
  test (F57's file: one line; if F57 lands first, merge main and keep both).
- **D6 Smoke:** no step uses the gate or `--min-registrations`; the postpone step moves 30 min or more (inside the new
  15-minute rule). Run in full on drop-backend (AC 3).

## Design
- `contracts:` sync (02ebbb71): `schema.d.ts`, `ws-types.ts` (`Postponed.startAt`/`postponedFromStartAt` required),
  `implemented.gen.ts` (B25a's five pendings gone).
- `packages/live`: `DropEnd = Closed | Cancelled`; `END_STATUSES` without postponed; a `postponed` → `moved` (in the
  room and outside it), or ignored without a start (D1); the testing sample's new start required; `onEnd`'s doc.
- Readers: `features/wait/leave-for.ts` (no postponed end), `features/live/room-access.ts` (POSTPONED status only),
  `lib/live.tsx` (an ended refetch on a cancel only), `features/my-drops/my-drops-screen.tsx` (POSTPONED as a cancel).
- No copy, no new API call, no ETB amount (My drops' refund line is the row's `refundedSantim`, as for a cancel).

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2MyDrops | `/me/drops/?tab=finished` | an old POSTPONED drop | `my-drops.test.tsx` (a mock drop set POSTPONED) | (the cancel card's own screens; no new screen) |

## Files
- `contracts/**`, `packages/api/src/{schema.d.ts,implemented.gen.ts}`, `packages/live/src/ws-types.ts`: the sync.
- `packages/live/src/{drop-state.ts,client.ts,testing/samples.ts}` and `drop-state.test.ts`, `client.test.ts`.
- `apps/miniapp/src/features/{wait/leave-for.ts,live/room-access.ts,my-drops/my-drops-screen.tsx}`, `lib/live.tsx`, and
  their tests (`leave-for.test.ts`, `room-access.test.ts`, `room.test.tsx`, `wait-room.test.tsx`, `my-drops.test.tsx`,
  `live.test.tsx`).
- `scripts/sync-contracts.test.mjs`: B25a's marks pinned gone.

## Acceptance criteria → tests
| AC | test | proof |
|---|---|---|
| 1 | `pnpm contract:sync --check` clean; the typecheck; `sync-contracts.test.mjs` "on today's contracts/…" (B25a's pendings gone, the four tasks left) | red on 0.13.32's contract (read in memory: five B25a pendings) |
| 2 | `drop-state.test.ts` "a postponed always moves the start and ends nothing…", "a postponed without a new start (an older server's gate) is ignored…"; `client.test.ts` onEnd and the moved/ignored room | red with the gate's ending back (or on main's code) |
| 2 | `wait-room.test.tsx`, `room.test.tsx`, `live.test.tsx`: a postpone never sends to the result or Detail, no wallet re-read, no ended refetch | red with the gate's ending back |
| 2 | `my-drops.test.tsx` "a drop the funding gate postponed…: as a cancel…"; the result's existing POSTPONED tests (`result-view.test.ts`, `result.test.tsx`), the room/waiting room's status routes | red on main's code (read as lost) |
| 3 | the real-backend smoke on drop-backend (`make seed-drop`, `DROP_PORT_BASE=4173`, on power) | green |
| 4 | the lean gate, the panel (contract-keeper, live-clock, money, spec, quality, design-match), the final `pnpm verify` | — |

## Risks
- Live: a postpone that ends a drop again, or a gate message that corrupts the countdown (D1) — unit tests both ways.
- Money: a refund implied for a postpone (none), the wallet re-read for a postpone (tested none), old gate drops
  misread as lost (fixed).
- Contract: the marks and the generated types (the sync's own check, the pin).

## Out of scope
Admin products and the postpone's 15-minute rule (F11); F57's query lifetimes; copy; the PRD's drift.

## Sub-tasks
None.
