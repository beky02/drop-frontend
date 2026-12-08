---
id: F97
title: "The signed-in Home on desktop (the owner, 8 Dec 2026): greeting, Next up, Starting soon, kits + vote, winners at 1024 px and wider"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F95] # main c13d023f (pushed): F93's guest desktop Home, F94's signed-in top bar and desktop-page list
frames: ["Desktop · Home · Next up: outbid"]
touches_money: true # Bid back's price, Join prices, the kits line, spent chips, the Next up spend line
touches_live: true # the Next up card's live clock and bids left, the starts-in boxes on server time
touches_ui: true
touches_api: false # the phone signed-in Home's reads; nothing new
touches_security: false
owns:
  - docs/tasks/F97/**
  - apps/miniapp/src/features/home/** # the signed-in desktop Home; the phone Home stays as it is below 600 px
  - "apps/miniapp/src/shell/desktop-pages.ts: `/` becomes \"everyone\" (and its test)"
  - "packages/i18n/src/messages/home/**: only new keys the desktop board needs"
  - e2e/home*.spec.ts
  - e2e/desktop*.spec.ts
---
# F97 — the signed-in Home on desktop

**Read first:**
- **The board:** `docs/tasks/F97/design/DkHome.dc.html`, the owner's "Desktop · English (1440 px)" page, row 3,
  "Home · Next up: outbid".
- **Rendered images**, 1440 px wide: `DeskHomeEN.png` and `DeskHome.png` (en and am).
- **The designer's page notes:** a top bar instead of the bottom nav, content up to 1,200 px wide, lists as grids (3
  across), one strong mint button per screen, and 600–1023 px as the phone layout centred at 480 px.
- **What it builds on:**
  - the phone signed-in Home (`signed-in-home.tsx`, `greeting.tsx`, `next-up/`, `your-drops.tsx`, `kit-card.tsx`,
    `vote/`, `winners-strip.tsx`);
  - F93's desktop guest Home (`features/home/desktop/`, the grid, kits + vote, winner cards, footer);
  - F94's signed-in top bar and `shell/desktop-pages.ts`.
- CLAUDE.md rules 2, 3, 7, 9, 11 and 12; the memories on route-gate chunking and no inline styles (CSP).

## Goal
A signed-in player on a laptop gets the owner's desktop Home instead of the phone column: the greeting, one wide Next up
card with the page's one strong button, Starting soon three across, Start a business (two kits and the vote), They
tapped last, and the footer. With it, every page a signed-in player reaches from the top bar's Home and Drops is
desktop.

## Scope
1. **Desktop chrome for signed-in people on `/`:** `desktop-pages.ts` `"/"` becomes `"everyone"`. The top bar is F94's
   signed-in bar, with Home active.
2. **Greeting:** "Good evening, <nickname>" (40/48) and its line ("1 drop is live · you're in 1 more"), from the phone's
   greeting and its own rules (time of day, counts).
3. **Next up** (one wide card, as the board): the photo with LIVE and, live, the clock; the card's heading, title, line
   and progress, from the phone's Next up pick and its states (outbid, leading, joined upcoming, …).
   - The strong button is the phone's: "Bid back · ETB N" **opens the live room**. There's no bid from Home and no
     sheet (rule 7, O38).
   - "Open the live room" sits under it.
   - With nothing to show, the card is absent, as on the phone.
4. **Starting soon** with "See all N drops ›" (opens `/drops`): three short cards in a row, using F93's desktop card.
   - "✓ You're in" and the soft "You're in · waiting room" when joined.
   - **No bell** on drops not joined (the owner, 7 Dec).
5. **Start a business:** the phone's line (`home.kits.rules`, its figures from `defaultDrop`), two big kit cards and the
   vote card in the third column (F93's grid). The vote card is in its signed-in state ("You voted for …" once voted, as
   the phone's F81).
6. **They tapped last:** three winner cards (F93's), with phone masks under rule 9.
7. **Footer:** F93's.
8. **Hover and keyboard,** as F93: cards lift, links underline, the pointer cursor.
9. **One strong button per view:** Bid back when Next up shows it; otherwise none is forced. Every card button is soft.

Out:
- the notifications panel board (the bell opens today's Notifications page);
- any other signed-in desktop page.

## Acceptance criteria
1. The board is matched at 1440, 1280 and 1024 px in en and am. `checkScreen()` passes, and no Amharic clips at 1024 px.
2. Next up's states show at desktop width: outbid (as the board), leading, joined upcoming, and none (no card). Bid back
   is a link to the live room, never a bid. Unit or e2e tests cover this.
3. At 768 px the signed-in Home is the phone layout centred at 480 px. At 360 px the phone signed-in Home's screens are
   unchanged.
4. The guest desktop Home (F93) is unchanged: its desktop e2e passes untouched.
5. There's no bell on drops not joined. Joined drops show ✓ and the waiting-room button.
6. Every route stays under the 300 KB gate. `/` was 292.30 kB. If the signed-in desktop parts can't fit, stop and tell
   the PM; going past 300 is the owner's call.
7. `pnpm verify` is green.

## Decided (8 Dec 2026, the PM)
- **Nothing new from drop-backend:** the phone signed-in Home's reads serve the board, and its Next up pick already has
  every state.
- **Bid back opens the live room** (the phone's rule, from CLAUDE.md rule 7 and O38). The board's button keeps its
  label and price.
- **The owner's standing answers:** no bell on drops not joined; phone masks only from the API; phase-1 copy.
- **Copy:** reuse the phone Home's keys. New strings are copied from the board in both languages (am literally). Money
  copy that isn't already approved: stop and ask the PM.

## Notes
- **Size:** M–L; most parts exist from the phone Home and F93.
- **Reviewers:** spec-verifier, quality-reviewer, design-match, money-reviewer and live-clock-reviewer.
- **No smoke step needed:** nothing new is read.
- Merge yourself into local main when green (never push).
