---
id: F101
title: "How it works and Fairness, the new mix (the owner, 9 Dec 2026), phone and desktop: prices as a product example, the 5-step clock, recent bid logs"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F100] # main 8ab9eeac; F99's desktop help pages
frames: ["Final · How it works (new mix)", "Final · Fairness (new mix)", "Desktop · How it works (guest, signed in)", "Desktop · Fairness (guest, signed in)"]
touches_money: true # the example figures, the cost chart and numbers box, the cap rule
touches_live: false
touches_ui: true
touches_api: true # /config defaultDrop, GET /drops?status=results (recent drops, a new first-page query), /public/hash/daily/{date}: all served
touches_security: false
owns:
  - docs/tasks/F101/**
  - apps/miniapp/src/features/how/** # phone + desktop How it works
  - apps/miniapp/src/features/fairness/** # phone + desktop Fairness
  - "apps/miniapp/src/lib/result-href.ts: new, one helper for 'a drop's result / bid log' links (F103 repoints it to the winner page)"
  - "packages/i18n/src/messages/{howItWorks,fairness}/**"
  - e2e/how*.spec.ts
  - e2e/fairness*.spec.ts
  - e2e/desktop-info*.spec.ts
---
# F101 — How it works and Fairness, the new mix

**Read first:**
- **The boards:** `docs/tasks/F101/design/V3Learn.dc.html` (phone) and `DkInfo.dc.html` (desktop).
- **Rendered images:**
  - phone: `FinHowEN.png`, `FinHow.png`, `FinFairEN.png` and `FinFair.png`;
  - desktop: `DeskHowEN.png`, `DeskHow.png`, `DeskFairEN.png` and `DeskFair.png`.
- **The owner's handover:** `docs/tasks/F103/design/handover.md`, sections 2 and 3, and "Backend for both pages".
- **Today's pages:**
  - phone `features/how/how-screen.tsx` and `features/fairness/fairness-screen.tsx`;
  - F99's desktop versions, in the same folders, with the shared side-menu layout.
- CLAUDE.md rules 3, 7, 8 and 12. The memories on small tests per task and copying Amharic literally.

## Goal
The owner's "new mix" of both pages, on phone and desktop.
- **How it works** says that prices depend on the product. It shows them as "Example: a phone drop", with step chips,
  the 5-step shrinking clock, the climb chart and a numbers box.
- **Fairness** shows the pledge, how the winner is decided, every bid on record (3 recent drops with bid-log links and
  the daily code), and the rules that protect you.

## Scope
1. **How it works, phone and desktop,** as the boards and handover §2:
   - the intro;
   - 4 steps (phone: one card; desktop: 2 × 2), with the bid-price chips;
   - the 5-step clock bar (grey, grey, amber, orange, red);
   - the cost card or panel, with the tag, the line, the 11-bar chart, the numbers box (entry · all N bids · most it can
     cost) and the refund line;
   - the practice card;
   - phone: "Fairness ›" at the bottom.
   - **Every number comes from `/config` `defaultDrop`:** the entry, the ladder (chips and chart), the max (equal to
     entry + ladder; show the server's max) and the phases' reset times (the clock bar's steps, as many as there are).
   - "Example: a phone drop" is the board's label copy. The chart keeps its screen-reader text.
2. **Fairness, phone and desktop,** as the boards and handover §3:
   - the intro;
   - the pledge card (the approved `fairness.pledgeBody`);
   - how the winner is decided (3 points);
   - every bid on record, with the 3 latest finished drops from `GET /drops?status=results`. Each row has its Bid log
     link through `resultHref()`, and a cancelled one shows "cancelled · all refunded".
   - the closed "For experts: today's verification code" row, as the phone does today (`/public/hash/daily/{date}`);
   - rules that protect you: the cap (with the example's max from `defaultDrop`), Limits **only with `flags.saferPlay`
     on**, and Cancelled drop.
   - phone: "How it works ›".
3. **`lib/result-href.ts`:** one helper for "open this drop's result / bid log". It points at today's bid log page for
   now; F103 repoints it to the new winner page.
4. **Phone:** the header with back and the title, and no bottom nav (as the board). **Desktop:** F99's side menu, with
   the article up to 880 px.

Out:
- the winner page (F103);
- any backend change;
- the designer's `GET /v1/config/game` and `/v1/fairness/recent` (not needed; see Decided).

## Acceptance criteria
1. All eight boards are matched (phone at 360 px; desktop at 1440, 1280 and 1024 px), in en and am. `checkScreen()`
   passes, and no Amharic clips.
2. Change `defaultDrop`'s ladder, entry or phases in a unit test, and the chips, chart, numbers box and clock bar follow.
   Nothing is hard-coded.
3. The Limits rule shows only with `flags.saferPlay` on. A unit test covers both states.
4. Fairness lists the 3 latest finished drops with working bid-log links, and a cancelled row reads "cancelled · all
   refunded". An e2e test on the mock covers this.
5. **The task gate is green:** small tests only (the owner, 9 Dec 2026). That's `pnpm check-changed`, the touched Vitest
   files, `pnpm build:mock`, this area's e2e specs and `pnpm size`, with every route under 300 kB.

## Decided (9 Dec 2026, the PM)
- **No new API:**
  - the example figures are `/config` `defaultDrop` (money in santim via `formatEtb()`);
  - the recent drops are `GET /drops?status=results`;
  - the daily code is `/public/hash/daily/{date}`.
  - If drop-backend's PM says `status=results` leaves out cancelled drops, the list shows the 3 latest it has.
- **Honest claims:**
  - "No house bidding" uses the approved pledge, with no "blocked" claim (staff blocking isn't built);
  - Limits shows only with safer play on;
  - the cap says "at most N bids".
- **Copy:** new strings are copied from the board in en and am (am literally). Money copy that isn't on the board or
  already approved: stop and ask the PM.

## Notes
- **Size:** M (two pages × two layouts, mostly content).
- **Reviewers:** spec-verifier, quality-reviewer, design-match and money-reviewer.
- Lane B. Merge yourself into local main when the task gate is green (never push).
