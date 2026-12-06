---
id: F87
title: "V3 Home, part 8: the guest's sign-up card as the Final design draws it — the drop mark, the number-only line, Sign up free →"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B
depends_on: [F86]
frames: ["Final · Guest home (poster hero slides)"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: false
touches_security: false
owns:
  - docs/tasks/F87/**
  - apps/miniapp/src/features/home/final-card.tsx
  - apps/miniapp/src/features/home/final-card*.test.tsx
  - "packages/i18n/src/messages/home/**: the final card's keys only"
  - e2e/home*.spec.ts # only the screens that show the final card
---
# F87 — V3 Home, part 8: the sign-up card

**Read first:**
- The board: `docs/tasks/F85/design/V3GuestFinal.dc.html`, the "Final call" block (from line 311). Its styles are the
  `th.fc*` entries (from line ~395) of the default theme, and its copy is the `t` objects (`tag`, `finalA`, `finalB`,
  `finalSub`, `f1`–`f3s`, `cta`, `livePill`). The owner's screenshots (6 Dec 2026) compare today's card with this board.
- F77's plan D7 (why the line and "One tap" were left out) and D8 ("N bidding"). F83's plan, on launch mode and the
  threshold for the pill.
- `apps/miniapp/src/features/home/final-card.tsx`, as F77 built it from the earlier V3 board.

## Why
The owner (6 Dec 2026): "This component is not similar to the design." The Final page's card has three things today's
card lacks:
- the DROP drop mark, 64 px, tilted −12°, top right on the mint glow;
- a line under the headline;
- "Sign up free" with an arrow after the words. Today it has the person-plus icon before them.

It also has a third tile, "One tap · telebirr or Telegram".

**The owner's decision (6 Dec 2026), "Number-only line":** phase 1 signs up only by phone number (`flags.telebirrLogin`
off; Telegram is F82). So:
- **en:** "Sign up in a minute with your number. No password, ever."
- **am:** በቁጥርዎ በአንድ ደቂቃ ይመዝገቡ። የይለፍ ቃል በጭራሽ የለም።

Both are the design's `finalSub` with "telebirr, Telegram or " / "በtelebirr፣ በTelegram ወይም " removed and nothing else
changed. Derive them from the design file with a script; never retype the Amharic. The card keeps two tiles (No password,
Nothing hidden). "One tap" and the full line wait for Telegram (F82).

## Scope
1. **As the board's default theme:**
   - the card, its glow (`fcDeco`) and the drop mark (aria-hidden; reuse the app's drop mark if one exists);
   - the tag, the headline with its band, the new line (`fcSub`: 15/22 px, 10 px under the headline);
   - the tiles (`fcTile`, `fcItemSub`), with the grid's spacing as the board, for two tiles;
   - the button (`fcBtn`): "Sign up free" then the arrow;
   - the live pill.

   Match the measures, colours and copy. Am follows the board's am `t`.
2. **The pill:** keep F83's rule. "· N bidding" shows only at or above `/config` `display.minPlayersToShow`. Locally the
   live seed drop has 2 players under the threshold of 50, so the owner sees "1 drop live now" there. That's right, not a
   gap.
3. **Copy:** add the new line's key in en and am (above); remove nothing still used. The person-plus icon goes if nothing
   else uses it.

Out:
- the One tap tile and the telebirr/Telegram line (F82);
- the card's theme options (mint/cream);
- anything else on Home.

## Acceptance criteria
1. Unit tests, red first:
   - the line in en and am, exactly as above;
   - two tiles, no One tap;
   - the button's text before its arrow;
   - the drop mark aria-hidden;
   - the pill's count only at or above the threshold (kept).
2. Screens at 360×800 in en and am (the guest Home's lower half), with `checkScreen()` green, matching the board.
3. `pnpm verify` is green. No smoke: no API, live, session or contract change.

## Notes
- Size S (~1 h). Reviewers: spec-verifier, quality-reviewer, design-match.
- Lane B (both lanes idle). Merge yourself into local main when the gate is green with no BLOCKER or MAJOR open (never
  push).
