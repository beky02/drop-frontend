---
id: F98
title: "Desktop loading states (the owner, 8 Dec 2026: \"the loadings … are for mobile only\"): every desktop page loads in its desktop shape at 1024 px and wider"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [F97] # F97 touches features/home and shell/desktop-pages.ts; start after its merge
frames: [] # no loading board: the PM's design call, skeletons that mirror each desktop board (Decided)
touches_money: false
touches_live: false
touches_ui: true
touches_api: false
touches_security: false
owns:
  - docs/tasks/F98/**
  - apps/miniapp/src/shell/** # the first paint at desktop width, the top bar while the session settles
  - apps/miniapp/src/features/home/** # the guest and signed-in desktop Home's loading
  - apps/miniapp/src/features/drops/** # All drops' loading
  - apps/miniapp/src/features/drop/** # the drop page's loading
  - "packages/ui/**: only a skeleton variant the desktop shapes need"
  - e2e/desktop*.spec.ts
  - e2e/home*.spec.ts # only new desktop loading screens
  - e2e/drops.spec.ts # only new desktop loading screens
  - e2e/*detail*.spec.ts # only new desktop loading screens
---
# F98 — desktop loading states

**Read first:**
- The owner (8 Dec 2026): "lets work on the loadings for desktop version, they are for mobile only".
- **The desktop pages and their boards:**
  - F93: the guest Home, `docs/tasks/F93/design/`;
  - F97: the signed-in Home, `docs/tasks/F97/design/`;
  - F94: All drops, `docs/tasks/F94/design/`;
  - F95: the drop page, `docs/tasks/F95/design/`.
- **How desktop loads today:**
  - `shell/desktop-pages.ts` and `shell/use-desktop.ts` (a JS media query);
  - `features/home/desktop/desktop-home-lazy.tsx` (`HOLDING`: a blank 392 px while the chunk loads);
  - `features/drops/desktop/desktop-drops-lazy.tsx` and `desktop-drops.tsx` (a desktop skeleton, but only once the
    chunk is in);
  - `features/drop/drop-detail.tsx` (the phone skeleton while the drop loads; `DESKTOP_HOLD` while the chunk loads).
- The memories on route-gate chunking and no inline styles in the exported HTML (CSP).

## Goal
At 1024 px and wider, a desktop page looks like its desktop self from the very first paint until its content arrives:
the top bar, then grey shapes laid out like the page's desktop board. Today the first paint is the phone column, with
its skeleton and bottom nav. It then jumps to desktop, and some pages show a blank area or the phone skeleton while
their desktop part and data load.

## Scope
1. **The moments covered,** at 1024 px and wider, on the four desktop pages (guest Home, signed-in Home, All drops, the
   drop page):
   1. **First paint and hydration.** The static export can't know the width, so the loading markup for desktop must be
      shown by CSS media queries, not by JS. There's no phone column, phone skeleton or BottomNav at desktop width, even
      before JS runs.
   2. **The session settling** (guest or signed in not yet known): a neutral top bar, the DROP logo with grey
      placeholders where the nav and the right-hand controls go. It becomes the guest or signed-in bar without a jump.
   3. **The desktop chunk loading:** a skeleton of the page instead of today's blank holdings (`HOLDING`,
      `DESKTOP_HOLD`).
   4. **The data loading:** the same skeleton, with the slow note after the usual delay (as the phone's `useSlow`).
2. **Skeleton shapes** (the PM's design call, no board): each mirrors its desktop board's blocks, at the same widths and
   heights, so nothing jumps when the content arrives. They use the kit's `Skeleton` look, with no shimmer under reduced
   motion.
   - **Guest Home:** the hero (headline lines, the button row, the poster stage), then a 3-card row.
   - **Signed-in Home:** the greeting lines, the wide Next up card, then a 3-card row.
   - **All drops:** the title, the 280 px sidebar (filter card and trust card) and the main column (2 big cards, 4
     tiles).
   - **The drop page:** the breadcrumb, the 680 px gallery block with thumbnails, the About block, and the panel
     (title, price, when box, cost tiles, button).
3. **Accessibility:** the loading region has `aria-busy="true"` and one polite "Loading" announcement, as the phone's.
   Skeleton shapes are hidden from screen readers.
4. **Below 1024 px nothing changes:** 600–1023 px keeps the centred phone layout with its skeletons, and below 600 px
   the phone is unchanged.

Out:
- the error and offline states at desktop width (if they look wrong too, a follow-up);
- pages without a desktop design (they keep the centred phone layout);
- any data or timing change: loading takes as long as it does; only its look changes.

## Acceptance criteria
1. At 1440 and 1024 px, each of the four pages shows its desktop skeleton for each moment in scope 1, in en and am. Hold
   the chunk and the reads in e2e. Screens are in `report.md`, and `checkScreen()` passes.
2. With JS held back (or on the exported HTML before hydration), a 1440 px page has no BottomNav and no 480 px column.
   An e2e proves it on at least the guest Home and All drops.
3. When the content arrives, the main blocks don't move: an e2e compares the skeleton's and the content's block
   positions on All drops and the drop page, within a few px.
4. At 768 and 360 px the loading screens are unchanged (existing screens untouched).
5. Every route stays under the 300 KB gate. Desktop skeleton markup in the phone's HTML must stay small; if it can't fit,
   stop and tell the PM.
6. `pnpm verify` is green.

## Decided (8 Dec 2026, the PM)
- **No loading board exists for desktop.** The skeletons mirror each page's desktop board. This is a design detail
  (memory: PM decides design details). The owner can redirect after seeing the screens.
- **CSS decides the first paint at desktop width,** because the static export renders without a viewport. JS then only
  confirms it.
- **The neutral top bar while the session settles** avoids showing a guest's Sign in to a signed-in player, or the
  reverse.

## Notes
- **Size:** M.
- **Reviewers:** spec-verifier, quality-reviewer and design-match.
- **No smoke step needed:** no API, live or money change.
- Merge yourself into local main when green (never push).
