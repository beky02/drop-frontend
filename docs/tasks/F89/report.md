# F89 report — the sign-up card's third tile, One tap

## Review brief
- **What changed:** the guest Home's sign-up card (`apps/miniapp/src/features/home/final-card.tsx`) gets the board's
  first tile, "One tap" / "telebirr or Telegram", with the board's hand icon (line 320) at 19 px in the 38 px tile; the
  grid goes from 2 to 3 columns (`grid-cols-3`, already in the stylesheet), 10 px apart (`gap-s-4`), as
  `docs/tasks/F85/design/V3GuestFinal.dc.html` lines 318–334.
- **Copy:** `home.f1`, `home.f1s` in en and am, written by a script from the board's lines 491 and 527 and checked
  codepoint by codepoint (all six tile strings SAME in both languages). No Amharic typed by hand.
- **Tests:** `final-card.test.tsx` "three tiles in the board's order …, en / am" (exact title and line per tile, icons
  19 px and hidden) replaces F87's "two tiles … no One tap". The line tests keep their exact strings; their card-wide
  "no telebirr/Telegram" check is dropped (the exact match already proves the line, review Q1). `home-screen.test.tsx`
  (outside `owns`, plan D4): the guest body test's "no Telegram" on the card → the card has three tiles (review Q2).
- **Risk:** low. No API, live, money, session or route change. Amharic fit at 360 px: plan D5.
- **The owner's decisions:** the tile with the board's copy (7 Dec 2026); the line above stays number-only (6 Dec).
- **Not done:** the line, any sign-in change (telebirr login flag, Telegram F82), anything else on Home.

## Automated gate
| check | result | command |
|---|---|---|
| unit (card + Home) | PASS 52/52 | `pnpm vitest run src/features/home/final-card.test.tsx src/features/home/home-screen.test.tsx` |
| lint + typecheck (changed) | PASS (0 errors; 10 old warnings elsewhere) | `pnpm check-changed` |
| guest Home screens | PASS 10/10, `checkScreen()` green | `pnpm screens --grep "home-guest"` |
| final `pnpm verify` | PASS on 5d69b76c (main eaf33572 in) under final-verify.lock, 10:06–10:19, run 1, no retry, no flake: check (all tasks green), build, size all under 290 (`/` 288.34, F87 288.31; `/drop` 289.56; `/drop/live` 288.59), live 106/106, static 1,082/1,082, dev 2/2 | `pnpm verify` |
| after F88 landed on main (c62d3be8) | merged into the branch (26afff92), no conflict: `pnpm check` PASS; guest Home + kits + F88's shell guest screens 14/14, `checkScreen()` green, the am card whole above F88's flat bar | `pnpm check`; `pnpm screens --grep "home-guest\|home-kits"` |
| size on the merged tree | not re-measured: F89 adds one svg and two keys to Home only and moved no other route on its own (`/drop` 289.56 vs main's 289.57); F88's final verify measured `/` 288.72, `/drop` 289.93 | — |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | red first: "three tiles …, en/am" and the guest body test failed on main's two tiles; green after 97abbf0f |
| 2 | PASS | `home-guest-final-{en,am}.png`, `home-guest-lower-{en,am}.png`, `checkScreen()` green |
| 3 | PASS | the final `pnpm verify` green on 5d69b76c; after F88's merge, `pnpm check` and the guest screens green on 26afff92; no smoke (no API, live, session or contract change) |

## Tests proven
- "three tiles in the board's order …, en" and "…, am": One tap moved last → both red; restored → green.
- The guest body test (`home-screen.test.tsx`), after Q2 "three tiles": One tap removed → red ("expected … to have a
  length of 3 but got 2"); restored → green (52/52 with the card's tests).

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| Final · Guest home | guest-final (the card whole) | `home-guest-final-am.png` | `home-guest-final-en.png` | yes: three top-aligned tiles; en subs wrap to two lines, am titles and subs to two or three, 13 px |
| Final · Guest home | guest-lower | `home-guest-lower-am.png` | `home-guest-lower-en.png` | yes |

## Self-review
- Server is right, money, clock, idempotency, live: not touched.
- New values: `f1`/`f1s` read only by the new tile; no other place shows them.
- Static export, boundaries, privacy: unchanged; the icon is local to the card (not the kit).
- Copy: via `packages/i18n`, en and am, from the board by script; no banned words.
- Screens: guest-final and guest-lower, am and en, looked at.

## Review findings
One pass: spec-verifier PASS, quality-reviewer PASS, design-match PASS. No BLOCKER or MAJOR.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality-reviewer | MINOR | the line tests' `not.toHaveTextContent(/telebirr\|Telegram/)` on the line can't fail after an exact `getByText` | fixed in the review-fix commit: dropped; the exact match is the guard |
| Q2 | quality-reviewer | MINOR | `home-screen.test.tsx` repeated the card's copy (outside owns) | fixed in the same commit: the page test counts three tiles; copy stays in `final-card.test.tsx`; proven red (2 tiles) / green |
| D1 | design-match | MINOR | en tile titles at 13/18 (`text-caption`) vs the board's 13/17; F87's, not changed here | follow-up (am needs its 20 px line for rule 8; an en-only 17 px line is optional) |

Notes: spec-verifier and quality-reviewer both flagged `home-screen.test.tsx` outside `owns` (plan D4); F88 doesn't
touch it. Fixes Q1 and Q2 weren't re-reviewed (MINOR, the one-pass rule).

## What changed
- The guest Home's sign-up card has the board's three tiles: One tap (telebirr or Telegram), No password, Nothing hidden,
  in three equal columns 10 px apart, the hand icon local to the card.
- `home.f1`/`f1s` in en and am, from the board by script (codepoints equal).
- The card's tests check the three tiles in order in en and am; the page test counts them.

## Deviations from the design
None. The line above the tiles stays number-only by the owner's call (6 Dec), as the spec says.

## Contract requests
None.

## Gaps
- Size wasn't re-measured on the tree with F88 merged (see the gate); `/drop` sits 0.07 kB under the gate after F88,
  untouched by F89.

## Follow-ups
- D1: an en-only 17 px line for the card's tile titles, as the board (optional; F87's measure).
