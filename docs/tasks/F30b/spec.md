---
id: F30b
title: "My drops (G2)"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F30a, F23b] # F23b syncs contract 0.13.8; main is at 0.13.14 (F37)
lane: B # the spec said A; lane A is on F28b then F31, so lane B takes it (the PM, 28 Nov 2026)
backend: [B22] # GET /me/drops and MyDropRow are still x-implemented false: mock-only until B22
owns:
  - apps/miniapp/app/me/drops/page.tsx
  - apps/miniapp/src/features/my-drops/**
  - packages/i18n/src/messages/myDrops/*
  - packages/api/src/queries/me.ts # myDropsQuery with a cursor (paging)
  - packages/api/src/mocks/areas/me/** # My drops pages and rows (every outcome, claimStatus, categories)
  - e2e/me.spec.ts # the G2 states (or e2e/my-drops.spec.ts)
  - e2e/my-drops.ts # the states helper
  - apps/miniapp/src/routes.ts # the /me/drops row only
  - apps/miniapp/src/lib/page-messages.ts # the /me/drops row only
  - docs/tasks/F30b/**
  - docs/tasks/F30c/spec.md # the split
frames: ["V2MyDrops", "V2MyDropsFinished", "V2MyDropsEmpty"]
touches_money: true # Bid back · ETB, spent of max, refunded amounts, the empty state's join price
touches_live: true # the live cards' clock
touches_ui: true
touches_api: true # GET /me/drops
touches_security: false # no phone, no write: only leaderHandle (the lead, 28 Nov); the handle change is F30c's
---
# F30b — My drops (G2)

**Split from F30** (27 Nov 2026), and again at its plan gate (28 Nov 2026, the lead: ~5.5–6 h past the ~4 h line).
The handle change moved to [F30c](../F30c/spec.md). F30's spec is the source for G2; this one narrows it. Read
`docs/tasks/F30/boards.md` §4 and §5.2.

## Scope
- F30's **G2 `/me/drops?tab=active|finished`**, all of it:
  - live cards on F26's followed-drop clock;
  - upcoming and postponed rows;
  - finished rows per outcome;
  - empty with and without a live drop;
  - cursor paging;
  - Tabs with ←/→, Home and End in a real browser (F20f's dropped check is F30b's).
- **Live mode before B22:** `GET /me/drops` isn't served (the client's gate answers `NOT_AVAILABLE_YET`). G2 shows
  its own state with the existing `me.soon` "Coming soon": never "No drops yet", never a retry loop.
- F26a's follow-up: finished rows' `claimStatus` from the claim; categories always in fixtures (C3).

**The owner's answers (28 Nov 2026):**
1. No counts on the tabs until the contract has totals.
2. No "Reminder on" badge (no field).
3. The empty state's live row names the open live drop it leads to and prices its button with that drop's own
   `entryFeeSantim` (`dropCard.joinLive` "Join live · ETB {entry}", approved; rule 7). There is no row when no live
   drop is open.

**For the owner at the plan:**
- the finished rows' result lines with amounts (not in money-copy.md);
- a won row on a FORFEITED drop (BACKLOG §3).

A line ships only once `approved` in money-copy.md.

## Acceptance criteria
1. `me.spec.ts` (or `my-drops.spec.ts`) `checkScreen()` en + am at 360×800:
   - active: live outbid, leading, zero-bid, upcoming, postponed;
   - finished: won, claimed, lost, no winner, cancelled, FORFEITED;
   - empty with and without a live drop;
   - loading, error, offline, and the live-mode "Coming soon".
2. Tabs move with ←/→ (wrapping), Home and End in a real browser, with a roving tabindex; the selected tab is in the
   URL (`?tab=`).
3. `my-drops.test.tsx`:
   - every amount is the row's (`nextFeeSantim`, `spentSantim` of `maxSpendSantim`, `refundedSantim`), with no
     "Bid back" when `nextFeeSantim` is null or every bid is used;
   - the empty state's join price is the live drop's own `entryFeeSantim`, and there is no row when none is open;
   - no tab counts and no "Reminder on";
   - paging fetches the next cursor and keeps the tab;
   - live mode shows "Coming soon".
4. Touch targets ≥ 48 px (the boards' 40 px tabs and buttons, 36 px practice link: built at 48, a recorded
   deviation).
5. Gate output (plan §4).
