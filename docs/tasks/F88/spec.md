---
id: F88
title: "V3 nav: the bottom nav as the Final design's D · Flat bar (the owner's pick, 6 Dec 2026), guest and signed in"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F84] # the guest bottom nav; F86 merged b3045a61
frames: ["Final · D · Flat bar · guest", "Final · D · Flat bar · signed in"]
touches_money: false
touches_live: false # the red dot reads only what the app already holds; no socket, no clock
touches_ui: true
touches_api: false # no new read
touches_security: false
owns:
  - docs/tasks/F88/**
  - packages/ui/src/kit/bottom-nav/**
  - apps/miniapp/src/shell/** # the page's bottom space, the live dot's data
  - e2e/nav*.spec.ts
  - e2e/shell*.spec.ts
---
# F88 — The bottom nav as D · Flat bar

**Read first:**
- The canvas https://claude.ai/artifact/HrUPZnUf5jjBGAEtbKzqjW, page "Final", row 3 "Bottom navigation: pick a style":
  the boards "D · Flat bar · guest" and "D · Flat bar · signed in" (en and am).
  - Their sources are `V3GuestFinal.dc.html` (copied in `docs/tasks/F85/design/`) and `V3HomeFinal.dc.html` (copied in
    `docs/tasks/F88/design/`), each with `navbar="d"`. The nav is the `<sc-if value="{{nv.d}}">` block (guest line 356,
    signed in line 312).
  - The owner's screenshot of it: `docs/tasks/F88/design/owner-flat-nav-2026-12-06.png`.
- The canvas note: "D · Flat bar: full width, stuck to the bottom, mint line on top of the active tab. Most familiar,
  gives the most room to content." And: "Red dots mean a drop is live."
- `packages/ui/src/kit/bottom-nav/BottomNav.tsx` (today's floating pill, from 05-design-system §4) and its users in
  `apps/miniapp/src/shell/app-shell.tsx`. F84's plan (guests get the nav; Me opens sign-in).
- CLAUDE.md rules 8 and 10. The memories on API calls: no new reads, no read per live event.

## Why
The owner (6 Dec 2026): "We need to work on changing the bottom nav UI. Check the design. I choose flat one." That is
board D, the Flat bar.

## Scope
1. **The bar, as board D, on every screen that has the nav (guest and signed in):**
   - Full width, stuck to the bottom: 64 px of tabs plus 12 px under them, plus the phone's safe area under that.
   - White, with a 1 px `#E3E5EE` line on top and the board's soft upward shadow. No float, no rounded pill.
   - Four equal tabs: Home · Drops · Winners · Me. Each is an icon (22 px, stroke 2) over its label, 4 px apart, the
     whole 64 px tall.
   - The active tab: icon and label `#1B1A3A`, label weight 800, and the 34 × 3 px mint `#22DDB0` line at the top of
     the tab (rounded at its bottom corners).
   - The others: `#8C8BA8`, weight 600.
   - The board's labels are 11/13 px. **Amharic stays at 13 px with line-height ≥ 1.5** (CLAUDE.md rule 8;
     `checkScreen()` enforces it). English follows the board, unless one size for both reads better. Decide it in the
     plan.
2. **The live dot on Drops:**
   - 8 px, `#D62F33`, with a 2 px white ring, at the icon's top right, blinking (1.2 s, as the hero's live dots).
   - It shows when the app already knows that a drop is live: the live list Home and Drops read, from its cache. Add no
     read, no poll and no socket for it.
   - Unknown (no cached list yet): no dot. Never faked.
   - Reduced motion: no blink, the dot stays.
   - It's decoration (`aria-hidden`). Drops' label already leads there. Say in the plan whether a screen reader should
     hear "live", and keep it to the existing copy if so.
3. **Spacing:**
   - `BOTTOM_NAV_SPACE` (the page's bottom padding) becomes the new bar's height plus the safe area (and the board's gap,
     if any).
   - The last row of every tab screen and a focused control still clear the bar.
   - Toasts, sheets and the sign-in sheet still sit right with the bar flush at the bottom. Check the shell's
     `ToastHost` offset.
4. **What stays:**
   - the tabs, their links, `aria-current`, the labels' copy;
   - for a guest, Me opens the sign-in sheet (F84);
   - four equal slots, so a long Amharic label never moves its neighbours;
   - touch targets ≥ 48 px (each tab is the full 64 px).

Out:
- the other nav styles (A, B, C, E);
- the desktop Home (no bottom nav on desktop);
- the header;
- any page's content.

## Acceptance criteria
1. Unit tests, red first (`BottomNav.test.tsx` and the shell's):
   - the active tab's line and weight;
   - the others' colour;
   - the live dot only when the cached live list has a live drop, never with no list;
   - no new request for it;
   - reduced motion: no blink;
   - the page's bottom space from the new height.
2. Screens at 360×800 in en and am, with `checkScreen()` green:
   - guest Home, signed-in Home, Drops, Winners, Me;
   - one with the live dot and one without;
   - the last row of a long list scrolled to the end, clear of the bar.
3. The request count on Home and Drops isn't higher than on main (`?readlog=1`).
4. `pnpm verify` is green. No smoke: no API, live, session or contract change.

## Notes
- Size M (~2 h). Reviewers: spec-verifier, quality-reviewer, design-match.
- Lane A, alongside F87 (lane B, the sign-up card). F87 touches the final card and Home's messages, F88 the kit nav and
  the shell: no overlap. Screens of the guest Home change in both, so whichever merges second re-takes them.
- Merge yourself into local main when the gate is green with no BLOCKER or MAJOR open (never push).
