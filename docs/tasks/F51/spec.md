---
id: F51
title: "Sync contract 0.13.31 (drop-backend B23b): the player's own bid receipts from the server (the bid log's \"(you)\", Report a problem's bids)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F48b (the PM, 30 Nov 2026); syncs after F50 (0.13.30) merges: one sync at a time
depends_on: [F48b, F50]
backend: [B23b]
frames: ["V2BidLog", "V2Help"] # My drops isn't a reader (the lead at the plan)
touches_money: true # the receipts' fees and spent; the report's bid references
touches_live: true # the room's own 201s vs `you.bidsUsed`
touches_ui: false # no new copy expected
touches_api: true
touches_security: false
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/live/src/ws-types.ts # generated (no WS change expected)
  - packages/api/src/mocks/** # `bids` on every MyDropState
  - apps/miniapp/src/features/{bid-log,help,live}/** # the receipts' readers only (My drops isn't one: the lead at the plan)
  - apps/miniapp/src/features/join/joined-screen.test.tsx # a MyDropState literal (the sync's fallout)
  - scripts/sync-contracts.test.mjs # the marks test pins the contract
  - e2e/live-backend.smoke.ts # one step, after lane B's F49 merges (both edit the smoke)
  - e2e/{bid-log,info}.spec.ts # Help's e2e is in info.spec.ts
  - e2e/bid-log.ts # its helper
  - docs/contract-requests/017-my-bid-receipts-and-ended-at.md # → synced
  - docs/tasks/F51/**
---
# F51 — Sync 0.13.31: the player's own bid receipts

**Read first:** drop-backend's CHANGELOG 0.13.31 and B23b's report (main daffd9f, no migration);
`docs/contract-requests/017-…`; `features/bid-log/bid-log-screen.tsx` (the "(you)" seqs from `MyDropState.bids`),
`features/help/{use-report-drop.ts,report-sheet.tsx,help-screen.tsx}` (Report a problem's `bidIds`), My drops.

## Goal
Integration first (the owner, 30 Nov 2026). drop-backend now serves **`MyDropState.bids` (required)** on
`GET /drops/{dropId}/me`: the caller's own accepted bids, oldest first by `seq`, at most 10, each `MyBidReceipt {bidId,
seq, bidNumber, feeSantim, paidWith, acceptedAt}` as its 201 gave; read in one snapshot with the rest (`bidsUsed` items;
`spentSantim` = `entryPaidSantim` + the BALANCE receipts' fees); `[]` when not registered, before the first bid and after
a cancel's refund; kept after the drop ends. The live room's `you` has no receipts: add each 201 yourself, or read `/me`
again when `you.bidsUsed` is ahead. Request 017 is answered in full.

## Scope
1. `pnpm contract:sync` (drop-backend main daffd9f, 0.13.31), **after F50's 0.13.30 is on main**; the generated types;
   the marks (`MyDropState.bids`, `MyBidReceipt` go).
2. The readers run on the server's receipts: the bid log's "(you)" rows; Report a problem's `bidIds` (the last 10;
   a cancelled drop sends `dropId` alone, with the wallet history's per-bid reference quoted as today); My drops and the
   room where they read the user's bids. A `FREE_TOKEN` receipt (test data before 0.13.2) moved no money: never counted
   as spent.
3. The room: after its own 201 the user's receipts are refetched (or the 201 added), and a `you.bidsUsed` ahead of the
   receipts triggers one fresh read; never a receipt invented locally (rule 2). *(At the plan: no "ahead" read is added —
   nothing in the room draws receipts, and the bid log and Help read `/me` fresh when they open; the room's own 201 already
   refetches it. Review S1.)*
4. While an API without 0.13.31 can answer, a `MyDropState` without `bids` keeps today's fallback.
5. Mocks: `bids` on every `MyDropState` (`[]` where none).
6. **The smoke (after lane B's F49 merges):** after the account's bids in the room, `GET /drops/{id}/me`'s receipts match
   the bids it made (count, `bidNumber`, fees from the ladder, `spentSantim`), the bid log shows "(you)" on exactly those
   rows, and Report a problem's sheet counts them.
7. `docs/contract-requests/017-…`: status `synced`.

Out: a cancelled drop's `bidId`s for the report (a new contract request through the PM if needed); speed work; copy.

## Acceptance criteria
1. `contracts/VERSION` 0.13.31; `pnpm contract:sync --check` clean; `pnpm check` green.
2. A test per reader (bid log, report, the room's refetch), each seen failing first; the FREE_TOKEN case. *(At the plan: My
   drops reads `GET /me/drops` and the live `you`, not the receipts: not a reader. Review S1.)*
3. The smoke step passes on drop-backend.
4. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper, money, live-clock, quality, spec.

## Notes
- Size M (~1.5–2 h).
