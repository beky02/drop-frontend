---
id: F95
title: "The drop and business-kit page on desktop (the owner, 8 Dec 2026): content left, sticky decision panel right, and the join pop-up"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F94] # the signed-in desktop top bar and the shell's desktop-page list
frames: ["Desktop · Drop detail · guest", "Desktop · Drop detail · upcoming", "Desktop · Business kit detail", "Desktop · Drop detail · live (you're in)", "Desktop · Join · confirm / top up first / you're in"]
touches_money: true # cost tiles, the cover line, the Join button's price, the join pop-up
touches_live: true # the when box (starts-in, the live clock, last taps), the timer chip, going live without a reload
touches_ui: true
touches_api: false # F90/F90b's reads; last taps from the room feed; nothing new
touches_security: true # the share menu's targets, the code copy, the sign-in → join carry-on
owns:
  - docs/tasks/F95/**
  - apps/miniapp/src/features/drop/** # the desktop layout over F90's page; the phone layout stays as it is below 600 px
  - "apps/miniapp/src/features/join/**: only the join sheet's presentation as a centred modal at 1024 px and wider"
  - "apps/miniapp/src/features/share/**: the desktop share menu"
  - "apps/miniapp/src/shell/**: only adding /drop to F94's desktop-page list"
  - "packages/i18n/src/messages/{dropDetail,dropMore,join,share}/**: new keys for the desktop page only"
  - e2e/*detail*.spec.ts
  - e2e/desktop*.spec.ts
---
# F95 — the drop and business-kit page on desktop

**Read first:**
- **The boards:** `docs/tasks/F95/design/DkDetail.dc.html` and `DkJoin.dc.html`, the owner's "Desktop · English
  (1440 px)" page.
- **Rendered images**, 1440 px wide:
  - `DeskDetailGuestEN.png`, `DeskDetailEN.png` (upcoming), `DeskDetailKitEN.png` and `DeskDetailLiveEN.png` (live,
    joined), with the am versions without `EN`;
  - the join pop-up: `DeskJoinEN.png`, `DeskJoinTopupEN.png` and `DeskJoinDoneEN.png`.
- **The owner's handover:** `docs/tasks/F94/design/handover.md`, the detail half. "Decided" below wins over it.
- **What it builds on:**
  - F90's and F90b's spec and code: the phone drop page's data, blocks, cost card, balance line, share row and
    help card;
  - F93 and F94: the breakpoints, top bars, footer and sign-in modal.
- CLAUDE.md rules 2, 3, 5, 7, 9, 11 and 12.

## Goal
On a laptop, a drop's page reads like a product page: the photos and the prize's content on the left, and a sticky
decision panel on the right with the one strong button. Coming up next runs under both. Joining opens a centred pop-up,
not a bottom sheet.

## Scope
1. **Layout** (1024 px and wider; add `/drop` to F94's desktop-page list):
   - the top bar, then the breadcrumb "Drops › <name>";
   - main 680 px and the panel taking the rest (480 at 1440), with a 40 px gap;
   - Coming up next under both, then the footer.
2. **Gallery:**
   - the main photo 440 px tall, using `image`: 1,080 px on staging, slightly soft on 2× screens, accepted (drop-backend's
     PM, 8 Dec);
   - the status chip (UPCOMING / LIVE) and "1/N";
   - the timer chip bottom left: upcoming "⏱ 5h 14m" for everyone; live, the red clock **for signed-in people only**
     (no guest clock);
   - 88 × 88 thumbnails as buttons (`imagesSmall`, else `images`), the active one with a 2 px ink ring;
   - clicking the photo opens a full-screen viewer with arrows and Esc, and focus returns on close.
3. **In the kit** (kits): F90b's rows (picture, "N × name", note, value) and the green total row, then the Start your
   business box.
4. **About the prize:**
   - the description;
   - **the key facts as they come** (0–4 tiles; none hides the block);
   - highlights in 2 columns (products);
   - the specifications table.
   - **No Condition, Warranty or Delivery tiles** (the owner, 7 and 8 Dec).
5. **How to win** (3 step tiles and "Try a free practice round ›") and **Fair play** (3 points opening Fairness), from
   the phone page's approved copy.
6. **Decision panel** (sticky at 24 px, padding 28; it stops before Coming up next and never covers it):
   1. the Business kit tag (kits) and the name at 32/40;
   2. "Prize worth" and the value (36 px, green), with the code chip: click copies, and "Code copied" is shown and
      announced;
   3. **When box, upcoming:**
      - "Starts in" with players on the right;
      - 4 boxes (days · hrs · min · sec) on server time;
      - the date and the Ethiopian date;
      - **"N joined in the last hour" as a count, with no avatars** (the owner, 8 Dec: "Count only"), hidden under
        launch mode as F90b.
   4. **When box, live:**
      - the live clock (56 px, red), the phase chip and the bidding count (signed in);
      - the date;
      - **Last taps**: the last 3 from the room feed's bid events, only for people who joined (rule 11). Hidden
        otherwise; guests see LIVE and the count;
      - live clock announcements only on phase changes.
   5. the cost tiles (Entry · Each bid range · Max spend, green), from the drop's own figures;
   6. **the cover line:**
      - signed in: F90's balance line;
      - joined and live: "You're in · N of M bids left" (from `mine` / the room);
      - guest: F90's phase-1 guest line, **not** the board's telebirr top-up line while `flags.topup` is off;
   7. "See every bid price ›";
   8. **the strong button** (62 px), with its small line:
      - upcoming: "Join · ETB 10" / "then bids from ETB 2";
      - live and joined: "Back to the live room" / "N bidding";
      - guest: the same label, opening sign-in, then carrying on to join with the same idempotency key flow as today;
      - joined, upcoming: the soft green "You're in · waiting room";
   9. **Share** (46 px) opening a small menu: Telegram, WhatsApp, Facebook, Copy link, with F90's targets. When live,
      "See all" (to `/drops`) sits beside it. **No Remind me** (the owner, 7 Dec: no bell on drops not joined);
   10. the entry-not-refunded line (F90's approved copy);
   11. under the panel, the Telegram help row (F90's rule: only with a t.me support link).
7. **Coming up next:** 4 tiles (F94's tile, no bell) and "See all ›", from the shared upcoming list, excluding this drop.
8. **Ended and cancelled:** a banner (the winner and "See the result", or "Cancelled · …"). The strong button is hidden.
   Use the phone page's approved copy. If the board's wording about refunds isn't already approved, stop and ask the PM.
9. **Going live without a reload:** the when box, the timer chip and the button switch on the socket's `started`.
10. **The join pop-up at 1024 px and wider:** today's join sheet, presented as a centred modal (`DeskJoin*` boards).
    - Its steps: confirm, then you're in, plus the top-up-first step only where today's sheet shows it under
      `flags.topup`.
    - Focus is trapped, Escape closes it, and there's one idempotency key per tap, as today. Below 1024 px it stays the
      sheet.
11. **Hover and keyboard:** panels and tiles lift, links underline, the pointer cursor; thumbnails, the code chip and
    the share menu work by keyboard.

Out:
- the live room, waiting room and result pages on desktop (later boards);
- the signed-in desktop Home.

## Acceptance criteria
1. All four detail boards are matched at 1440, 1280 and 1024 px, in en and am. `checkScreen()` passes, and no Amharic
   clips at 1024 px.
2. At 768 px the phone drop page is centred at 480 px; at 360 px F90's and F90b's screens are unchanged.
3. The panel sticks and stops before Coming up next, proven by an e2e scroll check.
4. The button is right for upcoming, live-joined, guest and joined-upcoming. The guest carries on to join after
   sign-in.
5. The code chip copies and announces. The share menu opens with its four targets, and the viewer opens, steps and closes
   with Esc.
6. There are no avatars, no Condition/Warranty/Delivery, no Remind me and no guest clock. Last taps show only for a
   joined person.
7. A `started` event switches the page from upcoming to live without a reload (e2e on the fake live server).
8. The join pop-up is a modal at 1440 px and a sheet at 360 px, with focus trapped and one key per tap.
9. Every route stays under the 300 KB gate. If it can't fit, stop and tell the PM.
10. `pnpm verify` is green.

## Decided (8 Dec 2026)
- **No new fields** (drop-backend's PM, 8 Dec):
  - `next` comes from the shared upcoming list;
  - `joinedLastHour` stays an integer;
  - last taps come from the room feed;
  - no `imageLarge`;
  - key facts stay B36's 0–4, with values up to 12 characters. The owner, through drop-backend's PM: "No, keep as is".
    There's no content check at publish and no photo, description or highlight minimum.
- **The owner (8 Dec):** "Count only" (no joiners' avatars); "Keep them out" (no Condition, Warranty or Delivery tiles).
- **The owner's standing answers:** no bell or Remind me on drops not joined; no guest live clock; phase-1 copy.
- **Copy:** reuse the phone page's keys. New strings are copied from the board in both languages (am literally). Money
  copy that isn't already approved: stop and ask the PM.

## Notes
- **Size:** L, with the join modal. Not split: the speed-up rule allows screen tasks up to ~4 h.
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer and
  security-reviewer.
- **Smoke:** run the drop page's existing smoke steps, since money, live and join are touched.
- Merge yourself into local main when green (never push).
