---
id: F77
title: "V3 Home, part 1: the foundations, the Home's drop cards (short, row, live, small) with their counters and states, the guest Home's body, Starting soon, and the new winner cards"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: []
frames: ["V3 Guest home (hero slides)", "V3 Home (Next up outbid)", "V3 Home · first visit"]
touches_money: true # the Join · ETB fee buttons and the "max" lines read the drop's terms and /config defaultDrop
touches_live: true # the live card's clock and counts from Home's live slots
touches_ui: true
touches_api: false # no new reads (docs/v3/plan.md)
touches_security: false
owns:
  - docs/tasks/F77/**
  - apps/miniapp/src/features/home/** # except hero/ (F78)
  - packages/i18n/src/messages/home/**
  - packages/ui/** # the new tokens (soft guest button, card style, mint glow, headline highlight) and AppHeader's V3 guest look
  - apps/miniapp/src/shell/app-shell.tsx # the header on Home: guest Sign in pill and language chip (F79 adds one line for its sheet's host)
  - e2e/home*.spec.ts
  - "one line each in packages/i18n/src/namespaces.ts and all-messages.ts if a new namespace is needed"
---
# F77 — V3 Home, part 1: cards, the guest Home's body, the winner cards

**Read first:**
- `docs/v3/plan.md` (the rules we keep over the handoff);
- `docs/tasks/F77/v3-map.md` and `home-today.md`;
- the handoff's `README.md` and `FRONTEND.md` §1, §2, §4.6, §5, §7–9;
- `docs/drop-handoff-v3/strings/` (`card`, the guest home and the winners keys);
- the screens `Guest home (hero slides).png`, `Home (Next up outbid).png` and `Home · first visit (starter drop).png`
  (720 px wide = 360 @2x).

## Goal
Make the Home look like V3 everywhere except the hero (F78) and the signed-in top (F80). A guest sees:
- the new top bar with Sign in;
- the fixed Sign up free button, the links row and the ticks row;
- "Live & coming up" as one short card, then row cards;
- the new winner cards;
- the final sign-up card and the footer.

A signed-in player sees the same cards in "Starting soon". All of it comes from the reads Home already makes.

## Scope
1. **Foundations** (FRONTEND §1), as `packages/ui` tokens:
   - the soft guest button;
   - the one card style (radius, inset line, shadow, mint glow behind pictures);
   - the mint headline highlight.

   The V2 tokens stay.
2. **The Home's cards** (§5), new components under `features/home/`. `/drops` keeps the V2 card.
   - **Short card:** picture stage, the UPCOMING or LIVE pill, the "✓ You're in" tag, and the white bar with
     "Starts in" and 3 boxes (the live version shows the clock and the phase chip). Then name and prize, players
     (bold) and when, and the button.
   - **Row card:** a 96 px tile with the day tag; name, prize, players, when; 3 boxes; the Join pill or the ✓ circle.
   - **Small "Your drops" card**, built here for F80 to place.
   - **Every state in §5.5 that today's data gives:**
     - upcoming, joined or not;
     - live, joined or not;
     - ended ("Drop ended · result coming");
     - guest (soft buttons).
   - **Counter (§5.4):** 3 boxes, days·hrs·min from 1 day out, else hrs·min·sec, two digits, on the server offset
     (`packages/core-ts` and the pong offset). At 0 the card turns into its live version.
   - **Live card clock:** from Home's live slots for a signed-in player. A guest has no ticket (B21a), so the guest's
     live card shows the LIVE pill and the count with no clock until drop-backend's Q1. Never show a made-up clock.
   - **No bell** until Q5 (no reminder for a drop you haven't joined in the contract).
3. **Guest Home body (§2, items 1 and 3–6, 8, 10–11):**
   - the top bar (logo, language chip, Sign in);
   - Sign up free → sign-in (F79's sheet once it merges; until then today's route with `next`);
   - the links row (How it works · 1 min → `/story?id=how`; Free practice → `/practice`);
   - the ticks row;
   - "Live & coming up": live first, then soonest, 3 cards, then "See all N drops" → `/drops`;
   - "They tapped last";
   - the final card ("1 drop live now · N bidding" from the live list);
   - the footer.

   Leave a fixed-height slot where F78's hero goes.
4. **Starting soon** on the signed-in Home: the same list rules. Joined drops stay, with "You're in · waiting room".
   The rest of the signed-in Home stays as today until F80.
5. **Winner cards (§2.8):**
   - the delivery-status pill, product and worth, avatar initial and handle;
   - the mask only when the winner opts in (`winnerPhoneMask`), else "Verified · number hidden";
   - the spent chip.

   With no winners, show the "Our first winners will show here" card → `/fairness`.
6. **Guest taps:** Join → sign-in with `reason=join` and `next` = that drop's join. The card body → the drop detail
   (public). A winner card → its result.
7. **Copy:** the handoff's strings, pasted literally into `packages/i18n` in both languages.
   - Amounts are ICU placeholders: a card's from the drop; "ETB 10 to join", "Max ETB 168" and the kit sub-line from
     `/config` `defaultDrop`.
   - Copy for kits, polls and Telegram isn't added yet (later tasks).
8. **Remove** the stories row and the V2 Home parts the V3 boards don't have.

Out:
- the hero (F78);
- the greeting, Next up, Get started and Your drops placement (F80);
- the sign-in sheet (F79);
- kits and big cards, polls, the bell, launch mode (backend first);
- `/drops` and every other V2 page;
- analytics.

## Acceptance criteria
1. Screens at 360×800 in en and am (`pnpm screens --grep home`) match the V3 boards' card, list, winner, final-card
   and footer parts, with every card state in §5.5 that the data gives. `checkScreen()` is green, and no Amharic is
   clipped at 360 px.
2. Unit tests (red first):
   - the counter's 3-box switch at one day, its tick and its turn to live at 0, on the server offset;
   - each card state;
   - guest buttons soft, Sign up free the only strong button on the guest Home;
   - the "max" lines read `/config`.
3. No new requests: the Home's request count with `?readlog=1` (F75 R7) is no higher than on main for a guest and for
   a signed-in player.
4. Guest Join → sign-in → back to that drop's join (e2e).
5. `pnpm verify` green; the route stays under the 290 kB gate.

## Notes
- Size L (~4 h). Reviewers: spec-verifier, quality-reviewer, design-match, money-reviewer (the amounts on buttons and
  in lines), live-clock-reviewer (the counter and the live card).
- This task resolves the design gaps itself and records each in `plan.md`. One example: §5.5's "Reminder on",
  "Back to the live drop" and "Drop ended" states aren't drawn, so they follow the drawn cards' layout with the V2
  copy. Any new copy goes to the owner through the PM.
