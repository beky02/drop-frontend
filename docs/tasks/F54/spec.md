---
id: F54
title: "Sync contract 0.13.32 (drop-backend B25 part 1): postponed drops on the server — \"Moved to …\", the waiting room's new countdown, the DROP_POSTPONED row"
status: in_progress # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # the PM, 1 Dec 2026; the only lane syncing
depends_on: [F52]
backend: [B25]
frames: ["V2Home", "V2Detail", "V2Join", "V2Waiting", "V2MyDrops", "V2Notifications"]
touches_money: true # "your entry carries over and isn't refunded"
touches_live: true # the WS `postponed` with a new start
touches_ui: true # the approved "Moved" lines, now from the server
touches_api: true
touches_security: false
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/live/src/ws-types.ts # generated
  - packages/api/src/implemented.test.ts # synthetic marks (no marked operation left)
  - scripts/sync-contracts.test.mjs # synthetic marks
  - packages/api/src/mocks/** # `postponedFromStartAt` on every DropSummary; the WS postpone with a new start
  - packages/live/src/drop-state.ts # the `postponed` with `startAt` (a move) vs without (the gate's stop), only if needed
  - apps/miniapp/src/features/{drops,drop,join,wait,my-drops,notifications}/** # the readers
  - e2e/live-backend.smoke.ts # one step: a two-admin postpone
  - e2e/{home,detail,wait-room,my-drops,notifications}*.spec.ts
  - docs/tasks/F54/**
---
# F54 — Sync 0.13.32: postponed drops on the server

**Read first:** drop-backend's CHANGELOG 0.13.32 and B25's report (main c9de52b, migration 0023); `docs/v2/money-copy.md`
§8 (the approved "Moved" lines: `dropCard.moved`, `dropCard.movedOpen`, `join.moved`, `waitingRoom.moved`,
`notifications.moved`); `packages/live/src/drop-state.ts` (both forms of `postponed`, drop-state.ts:327–337);
`features/wait/wait-screen.tsx` (the moved banner), the cards, Detail, the join sheet, My drops, H3.

## Goal
Integration first (the owner, 30 Nov 2026). This is the last drop-backend task the mini-app's screens waited for. B25
part 1 serves the two-admin postpone. The owner's answers at its gate (1 Dec 2026, word for word): the cap "No cap";
cancel's creator rule "No, any 2nd admin (Recommended)"; the funding gate "Postponed drops skip it (Recommended)"; the
SMS "Approve the draft (Recommended)".
- `DropSummary` / `DropDetail.postponedFromStartAt` (required, null unless moved); `MyDropRow.postponedFromStartAt` set.
  A moved drop stays SCHEDULED, upcoming and open to joins.
- WS `postponed` **with** `startAt` and `postponedFromStartAt`: an admin moved it and it doesn't end (V5: the new
  countdown). **Without** them: the funding gate's stop and refund (until B25a).
- `Notification.type DROP_POSTPONED {startAt, previousStartAt}`, one per postpone.

## Scope
1. `pnpm contract:sync` (drop-backend main c9de52b, 0.13.32); the generated types; the marks (B25's rows go; no marked
   operation or WS property is left, so `implemented.test.ts` and `sync-contracts.test.mjs` take synthetic marks, as in
   0.13.9/0.13.10/0.13.12).
2. The readers on the server's fields, with the approved §8 lines (no new copy): Home's and Drops' cards ("Moved to …"
   for a joiner, `movedOpen` for anyone else), Detail and the join sheet ("Moved from …"), the waiting room (the moved
   banner and the **new countdown** from the WS `postponed`'s `startAt`, the drop staying SCHEDULED), My drops' row, H3's
   DROP_POSTPONED row.
3. The live client tells the two `postponed` forms apart (a move keeps the drop and its waiting room; the gate's stop ends
   it with its refund), with a test each.
4. While an API without 0.13.32 can answer, a missing `postponedFromStartAt` keeps today's behaviour.
5. Mocks: `postponedFromStartAt` on every `DropSummary`/`AdminDropRow` (null where not moved); the WS move.
6. **The smoke:** a seeded SCHEDULED drop the account joined, postponed by the two dev admins (202 then 200): the card,
   Detail, the waiting room's banner and new countdown (from the socket, no reload), My drops and the DROP_POSTPONED row on
   H3; skipped with its reason without admin tokens.

Out: B25a (the funding gate's removal: POSTPONED no longer produced; its own sync later); the admin console's postpone
(V14, on hold); speed work; new copy.

## Acceptance criteria
1. `contracts/VERSION` 0.13.32; `pnpm contract:sync --check` clean; `pnpm check` green.
2. A test per reader and per `postponed` form, each seen failing first; `checkScreen()` on the moved states in en and am.
3. The smoke step passes on drop-backend (`DEV_TLS=1`).
4. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper, money, live-clock, quality, spec,
   design-match.

## Notes
- Size M (~2 h). The Mac must stay awake and on power for the smoke (drop-backend freezes while it sleeps).
