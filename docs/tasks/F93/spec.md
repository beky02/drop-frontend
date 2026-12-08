---
id: F93
title: "Home on desktop, guest, 1024 px and wider (the owner, 8 Dec 2026); phone layout centred at 480 px from 600 px"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F92] # merged d1c7fc90 + a34c0c60
frames: ["Final · Home on desktop (guest, 1440 px)"]
touches_money: true # the hero's Max ETB 168, the kits line, Join prices, the winners' spent chips
touches_live: true # the hero's live poster, the live card's LIVE state, the starts-in boxes on server time
touches_ui: true
touches_api: false # the same shared reads as the phone Home; no new read
touches_security: true # sign-in opens as a modal on desktop; the winners' phone masks (rule 9)
owns:
  - docs/tasks/F93/**
  - apps/miniapp/src/features/home/** # the desktop guest Home; the phone Home stays as it is below 600 px
  - apps/miniapp/src/shell/** # the desktop top bar, and the 480 px centring from 600 px
  - apps/miniapp/src/features/auth/sign-in-host.tsx # the sheet becomes a centred 480 px modal at 1024 px and wider
  - apps/miniapp/src/features/auth/sign-in-sheet.tsx
  - apps/miniapp/src/features/auth/components/sign-in-dialog.tsx # the sheet's <dialog>: the modal variant lives here (plan D8)
  - apps/miniapp/app/globals.css # the fixed bars in the 480 px column, the backdrop, the pointer cursor (plan D8, D14)
  - e2e/check-screen.ts # a `screen` option, so checkScreen() runs at 1440, 1280, 1024 and 768 (plan D8)
  - "packages/ui/**: only a breakpoint token or a modal variant, if the kit needs one"
  - "packages/i18n/src/messages/home/**: only new keys the desktop needs (the top bar's nav labels and footer, if missing)"
  - e2e/home*.spec.ts
  - e2e/desktop*.spec.ts # new: the widths 1440, 1280, 1024, 768 and 360
---
# F93 — Home on desktop (guest)

**Read first:**
- **The board:** `docs/tasks/F93/design/HomeDesktop.dc.html`, the owner's design canvas, Final page row 4, "4 · Home on
  desktop (guest, 1440 px)".
- **Rendered images**, at 1440 px wide: `FinHomeDesktopEN.png` and `FinHomeDesktop.png` (en and am).
- **The owner's handover**, below under "The owner's handover (8 Dec 2026)", with the corrections in "Decided".
- **The phone Home it widens:** `features/home/guest-home.tsx`, `hero/`, `kit-card.tsx`, `vote/`, `winners-strip.tsx`,
  `final-card.tsx` and `home-footer.tsx`. Its copy is already in `packages/i18n` `home`, in both languages.
- CLAUDE.md rules 7, 8, 9, 10, 11 and 12. The memories on the route gate's chunking lessons, and on no inline styles in
  the exported HTML (CSP).

## Goal
A guest who opens DROP on a laptop gets a real desktop page instead of a stretched phone screen. It has a sticky top
bar with the navigation, the hero's four poster slides beside the headline, and cards three to a row. The owner's
direction (8 Dec 2026): "from now on we going to work on the desktop version". This is the first desktop page.

## Scope
1. **Breakpoints:**
   - **1024 px and wider:** the desktop guest Home.
   - **600–1023 px:** the phone layout, centred at 480 px wide.
   - **Below 600 px:** the phone layout as it is today, pixel for pixel; no phone screen changes.
2. **Grid:**
   - Content is at most 1,200 px wide and centred. From 1024 to 1279 px it has 48 px side padding and shrinks.
   - Three equal columns with 24 px gaps.
   - Section titles are 30/38 px, weight 800.
   - There is no bottom nav; the top bar carries the navigation.
3. **Top bar** (76 px, sticky; it gets a white background and a hairline once the page scrolls):
   - DROP logo.
   - Nav pills: Home (active, white pill) · Drops (red dot while a drop is live) · Winners · How it works · Fairness.
   - Right: the language chip (globe and "አማ"/"EN", switching as today's language setting does) and the dark Sign in
     pill.
4. **Hero** (1200 × 380): the phone's four poster slides, in the same order and the same 6 s timing, looping.
   - **Left column (560 px):** the headline at 76/80 px (Amharic 56/70) with the mint highlight on line two, and the line
     under it at 20/30 px.
   - **Right:** the poster stage scaled 1.65×, with the dots under the picture (8 px, the active one 22 px).
   - **Fixed under the slides** (it never moves with them): Sign up free (58 px, mint), "▶ How it works · 1 min" and
     "Free practice", then the ticks: Free to sign up · Max ETB 168 · Every bid public.
   - **Pausing:** on hover, on focus and when off-screen. When focused, ← and → change slides. Reduced motion shows
     slide 1 only.
5. **Live & coming up**, with "See all N drops ›" opening `/drops`:
   - three short cards in one row, the live one first;
   - guests' Join buttons are soft and open sign-in.
6. **Start a business**, with the phone's line and See all:
   - two big kit cards and the vote card in the third column, a grid instead of the phone's sideways row;
   - "Coming next: …" under the row.
7. **They tapped last**, with See all opening Winners: three winner cards. Each has:
   - the status chip on the photo;
   - the product and "Prize worth";
   - avatar, nickname, and the phone mask under rule 9;
   - the spent chip (entry included).
8. **Final call card**, centred and at most 760 px wide:
   - the chip, the title and the line;
   - the three points;
   - the full-width Sign up free button;
   - the "● N drop live now · N bidding" line.
9. **Footer:** How it works · Fairness · Help · Terms · Privacy, then the 18+ line.
10. **Sign-in at 1024 px and wider** opens as a centred 480 px modal instead of the bottom sheet. The steps are the same,
    and the person comes back to the same place afterwards.
11. **Hover:** cards lift (a stronger shadow), links underline, and everything clickable gets the pointer cursor.
12. **One strong mint button per view** (Sign up free). Every card button is soft for guests.
13. **Images:** cards use `imageMedium` (720 px) and the hero stage uses `image`, so both stay sharp on 2× screens where
    the catalogue gives large enough photos (see Decided). `loading="lazy"` below the fold.

Out (do not build here):
- the signed-in desktop Home: not designed yet. Signed-in people see the phone layout centred at 480 px, as in 600–1023;
- the other pages on desktop (Drops, a drop, Winners, Me…): the phone layout centred at 480 px with its bottom nav, until
  their desktop designs come;
- the reminder bell on drops not joined, and the guest live clock (see Decided).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. The board is matched at 1440 px, and at 1280 and 1024 px, in en and am. At 1024 px the cards fit three per row
   without clipping, and Amharic headings don't clip. `checkScreen()` passes at each width.
2. At 768 px the phone layout is centred at 480 px. At 360 px the phone Home's screens are unchanged (its existing
   `e2e/home*.spec.ts` screens pass untouched).
3. The hero slides match the phone's timing, dots and pause rules (hover, focus, off-screen, reduced motion, ← →), and the
   Sign up block never moves. Proven by unit or e2e tests.
4. The top bar is sticky, gains its background and hairline on scroll, and Drops shows the red dot only while a drop is
   live.
5. Sign-in opens as a modal at 1024 px and wider, with focus trapped and Escape closing it. The person returns to the same
   place afterwards. Below 1024 px it is still the sheet.
6. Hover states work on cards, links and buttons, and every clickable element has the pointer cursor.
7. Guests see no live clock and no bell; every card button is soft, and Sign up free is the only strong button in view.
8. Every route stays under the 300 KB gate (size-limit). Desktop-only parts must not grow the phone's first load more than
   they must (memory: route gate chunking lessons).
9. `pnpm verify` is green.

## Decided (8 Dec 2026, the PM, from the owner's standing decisions)
- **No guest live clock** (the owner, 5 and 7 Dec: "No clock for guests"). The board's live card shows "Live clock
  0:47" to a guest; guests see the LIVE tag and the count, as on the phone and the Drops tab.
- **No reminder bell on drops not joined** (the owner, 7 Dec: "Build without it"). The board's upcoming cards have the
  bell; they don't here.
- **No `GET /v1/home`.** The handover names it, but it doesn't exist. The page is composed on the client from the phone
  Home's shared reads (the 5 Dec call). Nothing new is read.
- **Copy is the phone Home's,** already approved, in both languages. That includes phase 1's "Sign up in a minute with
  your number": the board's "telebirr, Telegram or your number" is not used while `flags.telebirrLogin` is off and
  Telegram isn't built.
- **Phone masks under rule 9:** the API's `phoneMask` when it sends one, otherwise "Verified · number hidden". Never
  the board's sample masks.
- **Signed-in and other pages:** phone layout centred at 480 px until designed. This is the PM's design call, keeping
  every page usable on a laptop without inventing a layout.
- **Winners' chip: "Delivered" only** (the owner, 30 Nov 2026, request 022 "B: DELIVERED only"; F77 plan D2). The
  board's "Delivery booked" is not shown.
- **Photo sizes (settled with drop-backend's PM, 8 Dec):** the hero uses `image` and cards use `imageMedium` (720 px),
  falling back to `image`.
  - On staging, all 13 products' `image` is 1080×1080. There is no request 028 and no `imageLarge`.
  - The contract promises no width for `image`. When it's smaller than the stage, render it at its natural size,
    centred, and never stretch it.
  - Real products should come with `imageMedium` from the catalogue. That's a catalogue matter, not a contract one.

## Notes
- **Size:** L. It is the first desktop page and sets the breakpoints, the top bar and the modal for the pages after it.
  One task, not split (the speed-up rule allows screen tasks up to ~4 h).
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer, live-clock-reviewer and
  security-reviewer (the sign-in modal and the masks).
- **No smoke step needed:** nothing new is read, and the push smoke covers the phone Home. Add a desktop width to the
  smoke's Home step only if it's cheap.
- Merge yourself into local main when green (never push).

## The owner's handover (8 Dec 2026)
The text the owner pasted with the design, kept for the implementer. Where it disagrees with "Decided" above, "Decided"
wins.

> Design: Final page, row 4 (guest home, 1440 px wide). It applies at 1024 px and wider. Between 600 and 1023 px, use
> the phone layout centred at 480 px wide. Below 600 px, use the phone layout as is.
>
> Grid: content is at most 1,200 px wide and centred (120 px each side at 1440 px); from 1024 to 1279 px, 48 px side
> padding and the content shrinks. Cards sit in 3 equal columns with 24 px gaps. Section titles are 30/38 px, weight
> 800. No bottom nav; the top bar carries the navigation.
>
> Top to bottom: 1. Top bar (76 px, sticky; white background and a hairline once you scroll): DROP logo; nav pills Home
> (active, white pill) · Drops (red dot while a drop is live) · Winners · How it works · Fairness; right: language chip
> (globe + "አማ"/"EN") and a dark Sign in pill. 2. Hero: the same 4 poster slides as the phone, in the same order (Last
> tap wins → Live now → Winner → Business kit), each 6 s, looping, in 1200 × 380 px; left column (560 px): headline at
> 76/80 px (Amharic 56/70) with the mint highlight on the second line, the line under it at 20/30 px; right: the phone
> poster stage scaled 1.65×, dots under the picture (8 px, active 22 px); fixed under the slides: Sign up free (58 px,
> mint) + "▶ How it works · 1 min" + "Free practice", then the ticks Free to sign up · Max ETB 168 · Every bid public;
> the slides pause on hover, on focus and when off-screen; when focused, ← and → change slides; reduced motion shows
> slide 1 only. 3. Live & coming up + "See all 5 drops ›" (opens `/drops`): three short cards in one row, the live one
> first; upcoming cards have the bell; guests see soft Join buttons that open sign-in. 4. Start a business, with "Win a
> whole kit to open a small business. Same rules: ETB 10 to join, max ETB 168." and See all: two big kit cards plus the
> vote card in the third column ("You pick the next prize", options with % bars, "Sign in to vote", "2,318 votes so far
> · voting ends Sunday"); under the row "Coming next: coffee stand, juice bar and tailoring kits." 5. They tapped last
> + See all (opens Winners): three winner cards, each with a status chip on the photo (Delivered / Delivery booked), the
> product and "Prize worth", avatar, nickname and masked phone, and a spent chip (entry included). 6. Final call card,
> centred, at most 760 px wide: a "Free to sign up" chip and "Ready for your last tap?" with a short line; 3 points: One
> tap · No password · Nothing hidden; a full-width Sign up free button, then "● 1 drop live now · 1,284 bidding". 7.
> Footer: How it works · Fairness · Help · Terms · Privacy, then "18+ only. DROP never asks for your telebirr PIN."
>
> Different from the phone: sign-in opens as a centred modal (480 px) instead of the bottom sheet, with the same steps;
> kits are a grid instead of a sideways row; hover states (cards lift, links underline, pointer cursor); still only one
> strong mint button per view (Sign up free), every card button soft for guests.
>
> Backend: no new endpoint; desktop uses the same guest `GET /v1/home` (`hero.slides`, `liveAndUpcoming` (desktop shows
> 3), `kits` (2 shown next to the poll), `winners` (3), `poll`, `liveSummary`). Photos appear up to about 380 px wide in
> cards and about 540 px in the hero stage; provide image sizes that stay sharp on 2× screens (about 800–1,100 px wide).
>
> Done checklist: content within 1,200 px, 3 cards per row at 1024 px without clipping; hero slides match the phone's
> timing, dots and pause rules, the Sign up block never moves; the top bar is sticky and Drops shows the red dot while a
> drop is live; sign-in opens as a modal and returns to the same place; hover states on cards, links and buttons;
> Amharic headings don't clip at 1024 px. The signed-in desktop home isn't designed yet; the new desktop page will cover
> it.
