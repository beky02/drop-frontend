---
id: F103
title: "The Winner detail page (the owner, 9 Dec 2026), phone and desktop: who won, what they spent, how it ended, every bid; the clock column waits for request 029"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F102] # the size trim first; F101's lib/result-href.ts (repointed here)
frames: ["Final · Winner detail · signed in", "Final · Winner detail · guest", "Desktop · Winner detail (result + bid log)", "Desktop · Winner detail · guest"]
touches_money: true # prize worth, the winner's spent and its entry + bids line
touches_live: false
touches_ui: true
touches_api: true # new reads on the page (result, bid pages, winners, log.csv) and a log.csv helper in packages/api (the lead, scope); request 029 (bid clocks) lands later → F103b
touches_security: true # the winner's and bidders' phone masks (rule 9), share links
owns:
  - docs/tasks/F103/**
  - "apps/miniapp/app/winner/**: new static route, `/winner/?code=DR-…` (query param, rule 1)"
  - apps/miniapp/src/features/winner/** # new: the page, phone + desktop
  - "apps/miniapp/src/lib/result-href.ts: repointed to the winner page"
  - "every link that opens a drop's public result: Winners cards, Home's They tapped last, All drops' Just ended, the winner notification, Fairness' bid logs (through result-href only)"
  - "apps/miniapp/src/shell/desktop-pages.ts: appending `/winner`"
  - "packages/i18n/src/messages/winner/**: new"
  - e2e/winner*.spec.ts
---
# F103 — the Winner detail page

**Read first:**
- **The boards:** `docs/tasks/F103/design/V3Winner.dc.html` (phone) and `DkWinner.dc.html` (desktop).
- **Rendered images:**
  - phone: `FinWinnerDetailEN.png`, `FinWinnerDetailGuestEN.png` and `FinWinnerDetail.png`;
  - desktop: `DeskWinnerDetailEN.png`, `DeskWinnerDetailGuestEN.png` and `DeskWinnerDetail.png`.
- **The owner's handover:** `docs/tasks/F103/design/handover.md`, section 1. "Decided" below wins over it.
- **Request 029:** `docs/contract-requests/029-bid-clocks.md`.
- **What it builds on:**
  - the existing bid log page (`features/bid-log/`, its end note);
  - the result page (`features/result/`);
  - the phone Winners and F100's desktop Winners cards;
  - F102's lazy desktop chrome.
- CLAUDE.md rules 1, 3, 9, 11 and 12; the memory on small tests per task.

## Goal
One public page for a finished drop, on phone and desktop, open to everyone. It shows who won, what they spent, how it
ended, and every bid, newest first. Every link that opens a drop's result goes here.

## Scope
1. **The route:** `/winner/?code=DR-…` (static export: query param, `useSearchParams` in `<Suspense>`). Desktop chrome
   at 1024 px and wider (append it to `DESKTOP_PAGES`). Below that, the phone layout, centred at 480 px from 600 px.
2. **Data (all served today):**
   - the drop's detail: product, photo, entry, ladder, `registeredCount`;
   - `GET /drops/{id}/result`: the winner, `winnerPhoneMask`, `winnerSpentSantim`, `winnerBidsUsed`, `totalBids`,
     `closedAt`, `winningBid`, `cancelReason`, `refundedSantim`;
   - `GET /drops/{id}/bids` pages: the log, with each price from the ladder;
   - `/winners`: More winners, excluding this drop;
   - `/public/drops/{id}/log.csv`: the desktop Download CSV.
3. **The prize card or panel:** the photo, the status chip (only "Delivered" when `deliveryStatus` is DELIVERED), the
   name, and "Ended <day, date · time> · <Ethiopian date>".
4. **The winner card or panel:**
   - the WINNER chip, avatar, nickname, and the mask only when sent (otherwise "Verified · number hidden");
   - "won <prize>";
   - 4 tiles: Prize worth · <handle> spent (gold) · Players (`registeredCount`, launch-mode rule) · Bids
     (`totalBids`);
   - "ETB N entry + K bids (a, b, c…)", from the entry, `winnerBidsUsed` and the ladder;
   - **Getting the prize: Won ✓ (`closedAt`) · Delivered ✓ when DELIVERED, else "On its way" with no date.** No "We
     called" step;
   - the strong "Find your next drop" (guests: the guest All drops), with Share beside it on desktop.
5. **The bid log:**
   - the line "Nobody bid in the N seconds after <winner>, so the clock hit 0:00 and <winner> won." N is
     `closedAt − winningBid.acceptedAt`, rounded down to whole seconds;
   - the yellow end row ("0:00 · <winner> wins"; desktop: "0:00 · no new bid in N seconds · <winner> wins"), always on
     top;
   - the newest 6 rows first, then "Show all N bids" pages more (phone: the rows; desktop: the table # · Server time to
     the ms · Player · Bid);
   - the winner's rows tinted; bidders' masks only when sent.
   - **No Clock column until request 029 is synced** (F103b adds it, red at 0:01 or less).
   - Desktop: "Download CSV" (the public `log.csv`).
6. **Fairness checks:** "Every bid timestamped by our server" · "Bid log locked at <closedAt>". **No "No DROP staff or
   test accounts joined"**: staff blocking isn't built.
7. **More winners:** 3 rows (phone) or cards (desktop) + "All ›" / "All winners ›".
8. **States:**
   - loading skeletons (desktop-shaped from the first paint, as F98);
   - "This result isn't public yet" while settling;
   - a cancelled drop: "Cancelled · everyone refunded" (approved refund copy) instead of the winner, with its log;
   - an unknown code: the not-found state;
   - error and offline as the app's.
9. **Links:** repoint `lib/result-href.ts` (F101) to `/winner/?code=…`. Every result or bid-log link goes through it:
   Winners cards, Home's They tapped last, All drops' Just ended, the winner notification and Fairness. A participant's
   own result screen (you won / didn't win) stays as it is.
10. **Phone:** the header (back → Winners · "Winner" · share), and the flat bottom nav with Winners active. Guests: Home
    goes to the guest home, and Me opens sign-in.

Out:
- the Clock column (F103b, after B38 and the owner's OK to sync 0.13.47);
- public delivery dates (private, request 022);
- removing the old bid log and result routes (they stay for participants and old links).

## Acceptance criteria
1. All six boards are matched without the Clock column (phone at 360 px; desktop at 1440, 1280 and 1024 px), in en and
   am, guest and signed in. `checkScreen()` passes.
2. The "Nobody bid in N seconds" line and the end row use the real `closedAt − winningBid.acceptedAt`. A unit test
   covers it.
3. "Show all" pages the log newest first, with the end row always on top. An e2e test covers this.
4. Delivery shows only Won ✓ and Delivered ✓ / "On its way", with no dates and no "We called". A cancelled drop shows
   "Cancelled · everyone refunded".
5. Masks appear only when sent, for the winner and bidders. A unit test covers this.
6. Every result link opens `/winner/?code=…`. An e2e test from Winners, Home and Fairness checks it.
7. Every route stays under the 300 kB gate.
8. **The task gate is green:** small tests only. That's `pnpm check-changed`, the touched Vitest files,
   `pnpm build:mock`, the winner and linked e2e specs, and `pnpm size`.

## Decided (9 Dec 2026)
- **drop-backend's PM:**
  - request 029 covers the bid clocks only (B38, on the owner's go);
  - delivery dates stay private (request 022, the owner's earlier call);
  - "locked at" is `closedAt`;
  - Players is `registeredCount`;
  - `status=results` includes cancelled drops;
  - no new endpoint (the designer's `GET /v1/winners/{code}` isn't needed).
- **The staff check is dropped** until staff blocking exists.
- **Copy:** new strings come from the board in en and am (am literally). Money copy that isn't on the board or already
  approved: stop and ask the PM.

## Notes
- **Size:** L (a new page, phone and desktop, and the link changes).
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer, security-reviewer and contract-keeper.
- **Smoke:** add or adjust the winner page's step in the real-backend smoke if cheap. The PM's full smoke before a push
  covers it.
- Lane A, after F102. Merge yourself into local main when the task gate is green (never push).
