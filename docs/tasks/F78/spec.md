---
id: F78
title: "V3 Home, part 2: the hero slides on the guest Home, picked on the client from today's reads, with the handoff's timing, loop, swipe, pause, reduced-motion and screen-reader rules"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F77] # merged 518bc1f4
frames: ["V3 Guest home (hero slides)"]
touches_money: true # the winner slide's spent amount and the "ETB 10 to join" line
touches_live: true # the live slides' card follows the live drop (signed-in clock, guest count)
touches_ui: true
touches_api: false
touches_security: false
owns:
  - docs/tasks/F78/**
  - apps/miniapp/src/features/home/hero/**
  - apps/miniapp/src/features/home/guest-home.tsx # the hero in F77's HeroSlot only
  - packages/i18n/src/messages/home/** # the hero keys
  - e2e/home-hero*.spec.ts
---
# F78 — V3 Home, part 2: the hero slides

**Read first:**
- `docs/v3/plan.md`;
- the handoff's `FRONTEND.md` §3 (all of it) and `BACKEND.md` §4 (which slides, in what order);
- `strings/*.json` (`hero`, `carL`, `cAria`);
- `Guest home (hero slides).png`. Its top shows slide 1; the design artifact has all five.

## Goal
A guest opening DROP sees the moving hero: the slides the data allows, 6 s each, looping forward, with dots. They can
swipe, tap a dot or pause it, and the Sign up free button below never moves.

## Scope
1. **Picking the slides on the client** (BACKEND §4), from what Home already reads. Skip any slide whose data isn't there.
   - **live:** the live product drop with the most players.
   - **mix:** the same drop, plus the latest eligible winner's strip, plus the next kit's strip. The kit strip waits
     for drop-backend's Q3; leave it out.
   - **winner:** the latest eligible winner, under V3-3's default: ended in the last 7 days, prize worth ≥ ETB 5,000.
     The mask follows the opt-in.
   - **poster:** always. It names the live or next drop in its pill.
   - **kit:** after Q3.
   - **Limits:** at most 5 slides. With nothing live: winner, poster, kit. One slide: no autoplay and no dots. None:
     the hero hides and the button row stays.
2. **Live data:**
   - a signed-in viewer never sees the hero (their Home has Next up, F80);
   - a guest's live card shows LIVE and the count with no clock until Q1 (no ticket without a session, B21a);
   - the winner receipt's "ETB 10 entry + N bids" split and "N players" wait for Q2;
   - until then the slide shows the total and the bids it has, never a made-up split.
3. **Motion and layout (§3.2–3.3):**
   - one shared height (the tallest slide at this width and language), measured after fonts load and again on resize
     and on a language change, with shorter slides centred;
   - 6 s per slide (hold 5.04 s, move 0.96 s), with the easing as given;
   - a forward loop through a copy of slide 1, which is `aria-hidden` and `inert`;
   - the dots grow from 6 to 18 px in step with the move;
   - the micro-animations, using transform and opacity only.
4. **Interaction (§3.4):**
   - swipe (40 px or a flick, following the finger);
   - dot taps with 24 px targets;
   - a pause on touch, hover, focus, off-screen (IntersectionObserver), a hidden tab, or the sign-in sheet open
     (`sheet=signin`);
   - a restart 3 s after release;
   - arrow keys while focused.
5. **Reduced motion:** no autoplay and no micro-animations. Slide 1 is shown. Swipe and dots switch at once (≤ 150 ms).
6. **Accessibility (§3.5):**
   - the region and roledescription attributes;
   - "2 of 5" labels;
   - off-screen slides `aria-hidden`;
   - clocks aren't live regions, and each card has its `cAria` label.
7. **Taps:** the live card → the drop detail; the winner → the result; the kit → its drop (after Q3); the poster →
   nothing.

Out:
- server-picked slides and admin order (later, with admin);
- kit slides and strips (Q3);
- a guest's live clock (Q1);
- analytics.

## Acceptance criteria
1. Fake-timer unit tests, red first:
   - the 6 s timing and the eased move;
   - the forward loop with no rewind;
   - the dots in step;
   - the pause rules: touch, focus, off-screen, hidden, sheet;
   - the restart 3 s after release;
   - reduced motion;
   - one slide (no autoplay and no dots); none (hidden).
2. The picking rules: a unit test per case in scope 1 (nothing live, no eligible winner, launch-mode style empty
   winners).
3. The button below doesn't move. An e2e reads its y on every slide in en and am at 360×800, and it's the same.
4. The screen-reader attributes are tested: one visible slide, the loop copy hidden and inert.
5. Screens of each slide in en and am match the boards. `checkScreen()` is green.
6. No new requests (`?readlog=1`). `pnpm verify` green, under the 290 kB gate.

## Notes
- Size M–L (~3–4 h). Reviewers: spec-verifier, quality-reviewer, design-match, live-clock-reviewer.
- When Q1 and Q2 land, a small follow-up adds the guest clock and the receipt split.
