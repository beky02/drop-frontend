# F59 report: sync 0.13.33 + 0.13.34, no funding gate

## Review brief
- **The sync** (02ebbb71, generated only): contracts 0.13.32 → 0.13.34 from drop-backend main a43ddc7 (its contracts are
  444bb93's): 0.13.33 B29 (admin products: nothing the mini-app reads), 0.13.34 B25a (no funding gate: WS `postponed`
  requires `startAt` and `postponedFromStartAt`; POSTPONED is no longer produced, old drops keep it; B25a's five
  pendings gone from `implemented.gen.ts`).
- **`packages/live`:** `DropEnd = Closed | Cancelled`; a `postponed` always moves the start (`moved`), in the room and
  outside it; one without a start (an older server's gate, e.g. staging before its redeploy) is ignored, never an end
  (plan D1). The testing sample's new start is required.
- **Readers:** the waiting room (`features/wait/leave-for.ts`), the room (`features/live/room-access.ts`, POSTPONED
  status only) and the live provider (`lib/live.tsx`, F57's file: the onEnd line) drop the gate's branch; My drops
  reads an old POSTPONED drop as a cancel with what came back (`my-drops-screen.tsx`), as the result does (plan D2).
- **Marks:** `scripts/sync-contracts.test.mjs` pins B25a's pendings gone (B21h, B23f, B25c, B26c stay).
- **Not done:** copy (none promises a postpone or refund for too few players: plan D4); "the results list" (no V2
  screen reads `status=results`: D3); admin (F11). ADR-019's "the funding gate is checked at the start" is history now.
- **Risk:** live (no postpone ends a drop; a gate message can't corrupt the clock), money (no refund implied, no wallet
  re-read for a postpone, old gate drops not shown as lost), contract (the marks).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `sync-contracts.test.mjs` "on today's contracts/…" (B25a's pendings gone; four tasks left) | 0.13.32's contract (read from git in memory; nothing written to `contracts/`) | red: five B25a pendings |
| `drop-state.test.ts` "a postponed without a new start (an older server's gate) is ignored in the room / outside it" | main's code (it ended the drop) | red, 2 |
| `drop-state.test.ts` "a postponed always moves the start and ends nothing…" | the gate's ending back in `drop-state` | red |
| `wait-room.test.tsx` "a postpone… never sends the waiting room to the result, and nothing re-reads the wallet" | the gate's ending back | red |
| `room.test.tsx` "a postpone is never an end…: the room sends no one to the result or Detail" | the gate's ending back | red |
| `live.test.tsx` "a postpone ends nothing…: no ended refetch…" | the gate's ending back | red |
| `my-drops.test.tsx` "a drop the funding gate postponed…: as a cancel…, never lost" | main's code (read as lost) | red |

## Automated gate (lean)
| check | result |
|---|---|
| `pnpm contract:sync --check` | clean (0.13.34) |
| `pnpm check` | PASS |
| `pnpm build` + `pnpm size` | PASS: the largest route 284.79 kB gzipped |
| `pnpm build:mock` + e2e (wait-room, live-room, my-drops, detail, connection-room, connection-screens) | PASS, 212 |
