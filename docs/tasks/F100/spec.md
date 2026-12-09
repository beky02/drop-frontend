---
id: F100
title: "Winners on desktop (the owner, 8 Dec 2026, lane B): header, 3-across winner cards, more by cursor, the Check any win band; stats and chips wait for B37"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F99] # main 65c0e0cb: F98's desktop loading pattern, F99's help pages (the band links to Fairness)
frames: ["Desktop · Winners · guest", "Desktop · Winners"]
touches_money: true # prize worth and the winners' spent chips
touches_live: false
touches_ui: true
touches_api: false # today's GET /winners (items + cursor); request 028's stats/filters come later (F100b)
touches_security: true # winners' phone masks (rule 9)
owns:
  - docs/tasks/F100/**
  - apps/miniapp/src/features/winners/** # the desktop Winners; the phone page stays as it is below 600 px
  - "apps/miniapp/src/shell/desktop-pages.ts: appending `/winners` (and its test)"
  - "packages/i18n/src/messages/winners/**: new desktop keys only"
  - e2e/winners*.spec.ts
  - e2e/desktop*.spec.ts # a new desktop-winners spec file
---
# F100 — Winners on desktop

**Read first:**
- **The boards:** `docs/tasks/F100/design/DkWinners.dc.html`, the owner's "Desktop · English (1440 px)" page, rows 1
  ("Winners · guest") and 3 ("Winners").
- **Rendered images:** `DeskWinnersGuestEN.png`, `DeskWinnersEN.png` and `DeskWinners.png` (am).
- **The owner's handover:** `docs/tasks/F100/design/handover.md`, the Winners part. "Decided" below wins over it.
- **Request 028:** `docs/contract-requests/028-winners-stats-and-category-filter.md`, for the stats and chips this task
  leaves hidden.
- **What it builds on:**
  - the phone `features/winners/` (`winners-screen.tsx`, `delivered-pill.tsx`, `https-photo.ts`);
  - F93's desktop winner card;
  - F98's desktop loading pattern (skeletons from the first paint, by CSS);
  - F94's top bars and `shell/desktop-pages.ts`.
- CLAUDE.md rules 3 and 9.

## Goal
On a laptop, Winners shows the owner's desktop page, as proof that real people win real prizes for little money: the
title and line, the winner cards three across, "Show more winners", and the dark "Check any win" band. Today it's the
phone column.

## Scope
1. **Desktop chrome:** append `/winners` to `DESKTOP_PAGES` as `"everyone"`. The top bar is the guest or signed-in one,
   with Winners active.
2. **Header row:** "Winners" (40/48) and the line, from the board, in both languages.
   - **The 3 number cards stay hidden.** `GET /winners` has no stats until request 028 (B37) is synced.
   - Build the slot so F100b only has to fill it, shown from 10 winners (the owner, 8 Dec: "From 10 winners").
3. **Category chips stay hidden** until 028's `filters` arrive (F100b). No All-only chip row.
4. **Winner cards,** three across (24 px gap), one per `GET /winners` item. Each card has:
   - the 170 px photo area (`imageMedium`, else `image`);
   - the status chip from `deliveryStatus` (Delivered / Delivery booked as the phone's pill; none when neither);
   - the prize name and "Prize worth ETB N" (`referencePriceSantim`; the line hides when null);
   - under a hairline: the avatar initial, `winnerHandle`, `winnerPhoneMask` **only when the API sends it** (rule 9:
     otherwise the phone's "Verified · number hidden"), and the gold spent chip (`winnerSpentSantim`, entry included);
   - hover lifts the card. A click opens **today's result page** for that drop (the owner, 8 Dec: "Phone result page").
5. **Show more winners** (outlined): the next page by `nextCursor`, newest first; hidden when there's no next page.
6. **The dark "Check any win" band:** the shield, the line, and "How fairness works ›" (F99's desktop Fairness).
7. **States:**
   - loading: 6 card skeletons, desktop-shaped from the first paint as F98;
   - no winners: "First winners coming soon" with a link to All drops (launch mode follows today's winner rules);
   - error: the app's G-state with Try again;
   - offline: today's banner.
8. **Below 1024 px:** the phone Winners, centred at 480 px from 600 px, unchanged below 600 px.

Out:
- the stats row and the category chips (F100b, after B37 merges and the owner OKs the 0.13.46 sync);
- a desktop result page (no board yet).

## Acceptance criteria
1. Both boards are matched at 1440, 1280 and 1024 px, guest and signed in, in en and am, with the stats and chips
   absent. `checkScreen()` passes, and no Amharic clips at 1024 px.
2. The cards show `winnerPhoneMask` only when sent, otherwise "Verified · number hidden". A unit test covers both.
3. "Show more winners" loads the next page by cursor and disappears on the last. An e2e test covers this.
4. A card opens that drop's result page.
5. Loading, no winners and error look right at 1440 px. The first paint is desktop-shaped (F98's pattern).
6. At 768 and 360 px the phone Winners is unchanged.
7. Every route stays under the 300 KB gate.
8. `pnpm verify` is green.

## Decided (8 Dec 2026)
- **The owner:** "From 10 winners" (the stats row) and "Phone result page" (cards open today's result page).
- **No stats or chips until 028 lands.** drop-backend builds them as B37, on the owner's go, with "Awarded + delivered
  only". This task leaves no client-side totals and no made-up numbers. F100b fills them after the sync.
- **Copy:** new strings come from the board in en and am (am literally); the phone Winners keys where they match.

## Notes
- **Size:** M.
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer and security-reviewer (the masks).
- **Smoke:** none needed (the read is today's).
- Lane B. Merge yourself into local main when green (never push).
