---
id: F85
title: "V3 Home, part 6: the guest hero as four poster slides (the owner's new design, 6 Dec 2026)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F83] # F78's hero code with F83's kit slide; no drop-backend work
frames: ["Final · Guest home (poster hero slides)"]
touches_money: true # the winner receipt (entry + bids), "no one spends over" (/config defaultDrop) and the kit's "Max spend" (maxSpendSantim)
touches_live: false # no clock for guests: LIVE and the bidding count from the lists, as today
touches_ui: true
touches_api: false # no new reads, no contract change
touches_security: false
owns:
  - docs/tasks/F85/**
  - apps/miniapp/src/features/home/hero/**
  - "packages/i18n/src/messages/home/**: the hero block only (F81 adds the vote block in the same files; the PM merges)"
  - e2e/home-hero*.spec.ts
---
# F85 — V3 Home, part 6: the poster hero

**Read first:**
- The design:
  - the canvas https://claude.ai/artifact/HrUPZnUf5jjBGAEtbKzqjW, page "Final · English (home & sign in)", board
    "Guest home (poster hero slides)". It was updated on 6 Dec 2026.
  - Its source is copied in `docs/tasks/F85/design/V3GuestFinal.dc.html`: the hero is the `v3p-car` block, and the copy
    is in the `t` objects (en and am).
  - The owner's screenshot of the four slides: `docs/tasks/F85/design/owner-hero-2026-12-06.webp`.
- `docs/v3/plan.md`, the owner's decisions: Q1 "No clock for guests", the "every drop" max lines, and V3-1 / V3-3.
- `docs/drop-handoff-v3/FRONTEND.md` §3: motion, swipe, dots, pause, reduced motion, a11y. All of it still holds,
  except what this spec changes.
- F78's and F83's specs and plans: today's hero, which this task reworks.

## Why
The owner redrew the guest hero (6 Dec 2026). Every slide is now built like "Last tap wins", with no boxes:
- a 2-line headline whose second line has the mint highlight;
- one picture on the mint glow, with one floating chip;
- one white pill;
- one line of text.

The "All three together" mix slide and the boxed winner and live cards go. Sign up free, the two links and the ticks
stay still under the slides, as today.

## Scope
1. **Slides and order:**
   - **Last tap wins** (poster) → **Goes home tonight** (live) → **Won for ETB {spent}** (winner) → **Win a business
     kit** (kit).
   - The poster is always there. Each other slide shows only when its data is there (never faked):
     - live: something is live;
     - winner: V3-3, from the last 7 days with a prize worth ≥ ETB 5,000;
     - kit: there is a next kit.
   - At most 4 slides. One slide: no autoplay and no dots (as today).
   - `pickSlides` loses `mix`.
2. **Every slide** (the design's numbers):
   - Size: 360 × 338, side padding 16, content centred.
   - Headline: two lines.
     - en: 48/50 px, weight 800, −1.6 px;
     - am: 36/46 px, −0.4 px;
     - the second line has the `#22DDB0` band (58–92%).
   - Picture area: 176 px, with a 280 px radial mint glow and the soft shadow line under the picture.
   - Pill: 30 px, white, 1 px `#E3E5EE` ring, 13 px/700.
   - Line: 14/20 px, `#3D3D5C`, centred.
   - The slides still share the tallest one's height (F78), so the button never moves.
3. **Last tap wins** (poster):
   - as today: the phone illustration with its bob, the red 0:03 chip with its pulse, and the pill naming the next
     drop (F78 D4);
   - the copy `tH1a`/`tH1b`, `pTap`, `tSub`.
4. **Goes home tonight** (live):
   - The headline `lvH1a`/`lvH1b`.
   - The picture: the live drop's own image, floating.
   - The chip: the design's red chip with the blinking dot, but it reads **LIVE** (am ቀጥታ) instead of a time. The
     owner decided this on 6 Dec 2026: "Red LIVE chip", which keeps Q1, no clock for guests.
   - The pill: "LIVE · {product} · {count} bidding" (`pLive`), with the blinking red dot. Launch mode hides counts under
     the threshold, as on the cards (F83).
   - The line `cSub`, with the drop's own entry fee: "… ETB {fee} to join."
   - Tap: the drop detail.
5. **Won for ETB {spent}** (winner):
   - The headline `wnH1a`/`wnH1b`, from `winnerSpentSantim`.
   - The picture: the prize's image, tilted 6°, floating.
   - The chip: yellow `#FFE55C`, with the trophy: "Winner · {handle}" (`wChip`).
   - The pill: "{product} · worth {referencePrice}" (`pWin`).
   - The line `wSub`: "{entry} entry + {bids} bids. Most players don't win, and no one spends over {max}."
     - `entryFeeSantim` and `winnerBidsUsed`;
     - `{max}` is `/config` `defaultDrop`'s maximum, the owner's "Keep it, default terms".
   - Tap: the result.
6. **Win a business kit** (kit):
   - The headline `ktH1a`/`ktH1b`.
   - The picture: the kit's image, floating.
   - The chip: light green `#E3F7EC` / `#11793F`, with the shield: "Max spend {kit.maxSpendSantim}" (`kbChip`).
   - The pill: the briefcase icon and "{kit name} · {day time}" (`pKit`).
   - The line: "{items} ({worth}) {phrase}."
     - Items come from `items`, as "{qty} × {name}" joined, with no client-side plurals of API names (the PM, 6 Dec).
     - `{worth}` is `referencePriceSantim`.
     - **`{phrase}` depends on the kit's category** (the owner, 6 Dec 2026: "One phrase per category"):
       - GAMING: "to open your own game zone";
       - BARBER: barber shop;
       - CAFE: café;
       - JUICE: juice bar;
       - TAILORING: tailor shop;
       - any other: "to start your own business".
     - Draft the en + am lines. GAMING's am is the design's (የራስዎን ጌም ዞን ይክፈቱ).
   - Tap: its drop.
7. **Copy:**
   - Take every en and am string from the design file's `t` objects, literally. Paste, never retype Amharic, and never
     use `\u` escapes.
   - A business kit is always የንግድ ኪት.
   - Delete the hero keys nothing uses any more: the mix, the boxed winner and the live card.
   - The money lines (`wSub`, `kbChip`) are the owner's design wording. If one differs from `docs/v2/money-copy.md`,
     list it in plan.md.
8. **Motion:**
   - as the design: the poster phone's bob (−8° → −6°, 3.2 s), the other pictures float 6 px (3.6 s), the 0:03 and LIVE
     chips pulse (1 s), and the live dots blink (1.2 s);
   - reduced motion: none of these.
   - Autoplay, dots, swipe and pause stay as F78 built them.

Out:
- the desktop Home (FinHomeDesktop);
- the bottom-nav styles on the Final page's row 3;
- the signed-in Home;
- the vote (F81);
- any new read.

## Acceptance criteria
1. Unit tests, red first:
   - the order poster → live → winner → kit;
   - nothing live: poster → winner → kit;
   - each slide skipped without its data, and never a mix slide;
   - the LIVE chip never shows a time;
   - the kit phrase for each category and the fallback;
   - the winner line adds up, with the max from `/config` `defaultDrop`;
   - the kit chip from `maxSpendSantim`;
   - launch mode hides the live pill's count under the threshold.
2. Screens at 360×800 in en and am, with `checkScreen()` green:
   - each of the four slides;
   - nothing live;
   - one slide.

   Sign up free sits at the same y on every slide, in both languages (F78's AC3 kept).
3. Home's request count isn't higher than on main (`?readlog=1`).
4. `pnpm verify` is green. No smoke: no API, live, session or contract change ("Smoke only when relevant").
5. The new copy is approved by the owner (through the PM) before the merge:
   - the five category phrases plus the fallback, en and am;
   - the LIVE chip's word.

   Quote the lines in `report.md`.

## Notes
- Size M (~2–3 h). Reviewers: spec-verifier, quality-reviewer, design-match, money-reviewer.
- Lane B, alongside F81 (lane A). Both edit `packages/i18n/src/messages/home/{en,am}.json`: F85 touches only the hero
  block. Don't merge: report "ready to merge", and the PM merges and settles any overlap with F81.
