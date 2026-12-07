---
id: F89
title: "V3 Home, part 9: the sign-up card's third tile, One tap · telebirr or Telegram (the owner, 7 Dec 2026)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F87] # the sign-up card, merged 14945d5e
frames: ["Final · Guest home (poster hero slides)"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: false
touches_security: false
owns:
  - docs/tasks/F89/**
  - apps/miniapp/src/features/home/final-card.tsx
  - apps/miniapp/src/features/home/final-card*.test.tsx
  - "packages/i18n/src/messages/home/**: the final card's tile keys only (f1, f1s)"
  - e2e/home*.spec.ts # only the screens that show the final card
---
# F89 — V3 Home, part 9: the One tap tile

**Read first:**
- The board: `docs/tasks/F85/design/V3GuestFinal.dc.html`, the "Final call" block's tile grid (lines 318–334): three
  columns, `repeat(3, minmax(0, 1fr))`, 10 px apart. The first tile has the hand icon (line 320's path), `t.f1` and
  `t.f1s`. Styles: `th.fcTile` and `th.fcItemSub` (lines 403–404). Copy: the en `t` (line 491) and the am `t`
  (line 527).
- F87's spec, plan and report: the card as it stands, with two tiles by the owner's 6 Dec "Number-only line" call.
- `apps/miniapp/src/features/home/final-card.tsx` and `final-card.test.tsx`.
- CLAUDE.md rules 8 and 10, and the memory on copying Amharic literally.

## Why
The owner (7 Dec 2026, in F88's session): "lets add it with one tap with telegram or telebirr". They attached the
board's crop: three tiles (One tap / telebirr or Telegram; No password / Just a 6-digit code; Nothing hidden / Every bid
is public).

F87 left the tile out by the owner's own 6 Dec call: phase 1 has telebirr login flagged off, and Telegram waits for F82.
F88's session told them first that the tile names both before either works. They chose the board's copy anyway. **This
replaces F87's "two tiles, no One tap".**

Their words cover the tile only. **The line above the tiles stays number-only** ("Sign up in a minute with your number.
No password, ever."), unless the owner says otherwise.

## Scope
1. **The third tile, as the board:**
   - first of three, before No password and Nothing hidden;
   - the hand icon from line 320 at 19 px in the 38 px tile;
   - the title `f1` and the line `f1s`, as the other two;
   - the grid becomes three equal columns, 10 px apart, as the board.
2. **Copy:** add `f1` and `f1s` to Home's messages in en and am.
   - en: "One tap" and "telebirr or Telegram" (line 491).
   - am: the board's am `f1` and `f1s` (line 527). Derive them from the design file with a script and compare
     codepoints. Never retype the Amharic.
3. **Amharic fit:** three columns at 360 px are narrow. Amharic stays at 13 px with line-height ≥ 1.5 (rule 8), as F87
   did for the two tiles. If a label wraps, the three tiles still line up at the top and the card still matches the
   board's rhythm. Say in the plan how it fits.
4. **Tests:** F87's unit test "two tiles … no One tap" becomes three tiles in the board's order, in en and am exactly as
   above. The line's test stays as it is.

Out:
- the line above the tiles (stays number-only);
- any sign-in change: telebirr login stays flagged off, and Telegram is F82;
- anything else on Home or the card.

## Acceptance criteria
1. Unit tests, red first: three tiles in order (One tap, No password, Nothing hidden), with en and am copy exactly as the
   board; the line unchanged.
2. Screens at 360×800 in en and am (the guest Home's lower half), with `checkScreen()` green, matching the board's three
   tiles.
3. `pnpm verify` is green. No smoke: no API, live, session or contract change.

## Notes
- Size S (~45 min). Reviewers: spec-verifier, quality-reviewer, design-match.
- Lane B. F88 (lane A, the bottom nav) touches the kit nav and the shell, not the card. The guest Home's screens change
  in both, so whichever merges second retakes them.
- Merge yourself into local main when the gate is green with no BLOCKER or MAJOR open (never push).
