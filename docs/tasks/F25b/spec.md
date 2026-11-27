---
id: F25b
title: "Drops paging, the bid log's order, the sim's five phases and postpone"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F25]
lane: B # split from F25 at its plan gate (27 Nov 2026): F25 → F25a → F25b
backend: [B19, B25, B26]
owns: [packages/api/src/queries/drops.ts (the `GET /drops` list's paging), "packages/api/src/mocks/areas/{drops,bids}/**",
  apps/miniapp/src/lib/live-demo/sim.ts, apps/miniapp/src/lib/live-demo/sim.test.ts, e2e/wait-room.spec.ts (the postponed countdown),
  "docs/tasks/F25b/**"]
frames: []
touches_money: false
touches_live: true # the sim's five phases with LAST, the postponed drop
touches_ui: false
touches_api: true
touches_security: false
---
# F25b — drops paging, the bid log's order, the sim's five phases and postpone

**Depends on:** F25 (the five-phase fixtures, today's phase components accepting a fifth)  
**Read first:** docs/tasks/F25/spec.md (the parent: its "GET /drops paging", "The bid log" and "The sim" bullets),
ADR-F12, contracts `GET /drops`, `GET /drops/{dropId}/bids`.

## Scope
The parent's three bullets, unchanged: `GET /drops` paging (the list query reads every page; MSW pages of 20; a cursor
from another status → 422), the bid log (`order=asc|desc`, `beforeSeq` with desc, `afterSeq` with asc; mixing →
422), and the sim (fast mode's five phases with kinds, resets ≥ 10 s and never increasing, the last a LAST at 0:10; a
"Postpone" step keeps the drop SCHEDULED, moves its start, sets `postponedFromStartAt`, sends WS `postponed` with the
new `startAt`).

## Acceptance criteria
1. The parent's AC 5 minus by-code (paging with > 20 drops, no item twice, 422 on a foreign cursor; desc pages with
   `beforeSeq`, 422 on `afterSeq` + desc).
2. The parent's AC 7 (the fast drop through all five phases to LAST, ending on the clock; a postponed drop stays
   SCHEDULED and today's waiting room counts down to the new start, e2e).
3. `pnpm verify` passes.
