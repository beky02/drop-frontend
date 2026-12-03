---
id: F59
title: "Sync contracts 0.13.33 + 0.13.34 (drop-backend B29, B25a): no funding gate — a postponed drop is always an admin's move with a new start; old POSTPONED drops still render"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F58 (the PM, 3 Dec 2026); lane B has F57
depends_on: [F58] # the lane's order only
backend: [B29, B25a]
frames: ["V2Home", "V2Detail", "V2Waiting", "V2MyDrops", "V2Result"]
touches_money: true # no copy may promise a refund or a postpone for too few players
touches_live: true # the WS `postponed`: `startAt` and `postponedFromStartAt` now required
touches_ui: true # the gate's "stopped and refunded" branch goes; old POSTPONED drops keep their look
touches_api: true
touches_security: false
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/live/src/ws-types.ts # generated
  - packages/api/src/implemented.test.ts # the marks table: B25a's five rows go
  - scripts/sync-contracts.test.mjs
  - packages/api/src/mocks/** # every `postponed` with both times; no gate postpone
  - packages/live/src/drop-state.ts # the `postponed` without `startAt` branch goes
  - apps/miniapp/src/features/{drops,drop,join,wait,my-drops,result,notifications,live}/** # the readers
  - e2e/live-backend.smoke.ts # only if a step assumed the gate
  - docs/tasks/F59/**
---
# F59 — Sync 0.13.33 + 0.13.34: no funding gate

**Read first:** drop-backend's CHANGELOG 0.13.33 (B29, admin products: admin only) and 0.13.34 (B25a, merged 444bb93);
F54's spec and report (the 0.13.32 readers, the "moved" lines, the gate branch); BACKLOG §3's 0.13.33/0.13.34 row;
`docs/v2/money-copy.md` §8.

## Goal
drop-backend removed the funding gate (the owner's O6): a drop starts at its time whatever its registrations, and only
a cancel refunds. Every `postponed` is now an admin's move: the drop stays SCHEDULED with a new start. The mini-app must
stop reading a `postponed` without a start as "stopped and refunded", and must never promise a postpone or a refund for
too few players. Old POSTPONED drops (staging has several, from the gate) still render where they appear.

## Scope
1. `pnpm contract:sync` to 0.13.34 (0.13.33 comes with it). It brings admin products (`POST`/`GET /v1/admin/products`,
   `AdminProductCreate`, `ProductImageUrl`, `AdminProduct`): nothing in the mini-app reads them.
2. **WS `postponed`:** `startAt` and `postponedFromStartAt` are required strings. Remove the "no `startAt` = the gate's
   stop and refund" branch (`packages/live/src/drop-state.ts`, the readers that F54 wired). Every fixture and mock that
   builds a `postponed` carries both times.
3. **Old POSTPONED drops:** `DropStatus`, `DropResult.status`, the results list and `/me/drops` still render POSTPONED
   (staging's "Ended" and "This drop was cancelled · Refunded" today, from the walk-through). Remove any copy that
   promises a postpone or a refund for too few players. Draft a line through the PM only if one is needed.
4. **Marks:** B25a's five rows leave the marks table (B21h 1, B23f 1, B25c 2 and B26c 4 stay). ADR-019's note "the
   funding gate is checked at the start" is now history (a note in the report, not an ADR edit).
5. **Smoke:** any step that assumed the gate. The smoke's own drops: `make seed-drop` as before.

Out:
- Admin (V14): publish, create and a postpone's 15-minute rule, `minRegistrations` (decides nothing until B25c):
  F11, after the mini-app.
- F57's query lifetimes (lane B). If the sync and F57 both touch a query file, merge main and keep both changes.

## Acceptance criteria
1. Contract 0.13.34 synced; `pnpm contract:sync --check` clean; the generated types compile.
2. Tests, each seen failing first: a `postponed` always moves the countdown; no reader shows "stopped/refunded" for a
   postpone; an old POSTPONED drop still renders on the result, My drops and the results list.
3. The real-backend smoke passes (DROP_PORT_BASE=4173, `make seed-drop` first), with the Mac on AC.
4. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper, live-clock, money, spec, quality,
   design-match.

## Notes
- Size S–M (~1.5–2 h).
- Staging test drops until the owner redeploys B25a there: `--start-in 60 --min-registrations 1`; after it,
  `--start-in 20` (drop-backend's PM, 3 Dec 2026).
