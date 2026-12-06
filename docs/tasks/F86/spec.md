---
id: F86
title: "V3 Home, part 7: the hero's dots as the design draws them, 6 px apart and only an indicator (the owner, 6 Dec 2026)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F85] # the poster hero, merged e7c2be19
frames: ["Final · Guest home (poster hero slides)"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: false
touches_security: false
owns:
  - docs/tasks/F86/**
  - apps/miniapp/src/features/home/hero/**
  - e2e/home-hero*.spec.ts
---
# F86 — V3 Home, part 7: the hero's dots

**Read first:**
- The board: `docs/tasks/F85/design/V3GuestFinal.dc.html`, the `.v3p-dot` rules (line 15–17, 28) and the
  `v3p-dots` row (line 110). The owner's two screenshots of the design (6 Dec 2026) show the same.
- F78's plan D13 (why today's dots are 48 × 48 buttons) and D14 (the pauses), F85's spec.
- `docs/drop-handoff-v3/FRONTEND.md` §3 (motion, swipe, pause, reduced motion, a11y), except what this spec changes.

## Why
The owner (6 Dec 2026), comparing localhost:3000 with the design: "the indicator in the design is like this, let fix
it. In the implementation it is far apart."

Today each dot is a 48 × 48 button (F78 D13, for CLAUDE.md rule 10), so the visible dots sit 48 px apart. The board
draws them 6 px apart and `aria-hidden`: an indicator, not a control.

**The owner's decision (6 Dec 2026), "Dots only show":** the dots only show which slide is on. They aren't tappable.
Slides change by swipe and autoplay. The keyboard uses the arrow keys on the hero. This replaces F78 D13 and F78's
"tap a dot".

## Scope
1. **The dot row, as the board:**
   - one row, `aria-hidden`, no buttons;
   - 6 × 6 px dots, the shown one 18 px wide;
   - 6 px apart, 10 px below the slides;
   - the colours, the width and colour transition in step with the move, and reduced motion all as today.

   Sign up free sits 14 px under the row, as on the board, and still at the same y on every slide (F78 AC3).
2. **Keyboard:**
   - With no dot buttons, the hero region itself takes focus (`tabIndex={0}`, the app's focus ring).
   - The arrows move between slides as today. Focus inside still pauses (F78 D14).
   - Links inside a slide (live, winner, kit) stay as they are.
3. **Screen readers:**
   - The region keeps its label and `aria-roledescription`, and each slide keeps its "n of total" label.
   - Nothing else announces the dots.
4. **Tests:**
   - Unit (`hero.test.tsx`):
     - the dots are `aria-hidden` with no buttons;
     - they grow 6 → 18 px in step;
     - the arrows switch slides on the focused region;
     - focus pauses.
   - e2e (`e2e/home-hero.spec.ts`): `show()` reaches a slide without the dot buttons, by focusing the hero and pressing
     the arrows (or by swipe). Pick one that keeps the screens stable.
   - The screens retaken.
5. Remove what nothing uses any more: the dot buttons' copy, if only they used it.

Out:
- the slides themselves;
- autoplay timing, swipe, the pauses' rules;
- the signed-in Home;
- the desktop Home.

## Acceptance criteria
1. Unit tests, red first, for scope 4's unit list.
2. Screens at 360×800 in en and am, with `checkScreen()` green (no small targets left in the hero):
   - the four slides;
   - nothing live;
   - one slide (no dots).

   The dot row measures as on the board (6 px gap, 10 px above, 14 px to Sign up free). Sign up free sits at the same
   y on every slide, in both languages.
3. `pnpm verify` is green. No smoke: no API, live, session or contract change.

## Notes
- Size S (~1 h). Reviewers: spec-verifier, quality-reviewer, design-match.
- Lane B. F81 (lane A, the vote) doesn't touch the hero. Merge yourself into local main when the gate is green with no
  BLOCKER or MAJOR open (never push).
