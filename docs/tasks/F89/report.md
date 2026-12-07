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
  "no telebirr/Telegram" check moved onto the line (plan D4). `home-screen.test.tsx` (outside `owns`, plan D4): the
  guest body test's "no Telegram" on the card → the line is still number-only and the first tile is One tap.
- **Risk:** low. No API, live, money, session or route change. Amharic fit at 360 px: plan D5.
- **The owner's decisions:** the tile with the board's copy (7 Dec 2026); the line above stays number-only (6 Dec).
- **Not done:** the line, any sign-in change (telebirr login flag, Telegram F82), anything else on Home.

## Automated gate
| check | result | command |
|---|---|---|
| unit (card + Home) | PASS 52/52 | `pnpm vitest run src/features/home/final-card.test.tsx src/features/home/home-screen.test.tsx` |
| lint + typecheck (changed) | PASS (0 errors; 10 old warnings elsewhere) | `pnpm check-changed` |
| guest Home screens | PASS 10/10, `checkScreen()` green | `pnpm screens --grep "home-guest"` |
| final `pnpm verify` | pending (F88 holds the lock) | `pnpm verify` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | red first: "three tiles …, en/am" and the guest body test failed on main's two tiles; green after 97abbf0f |
| 2 | PASS | `home-guest-final-{en,am}.png`, `home-guest-lower-{en,am}.png`, `checkScreen()` green |
| 3 | pending | the final `pnpm verify` |

## Tests proven
- "three tiles in the board's order …, en" and "…, am": One tap moved last → both red; restored → green.
- The guest body test (`home-screen.test.tsx`): red on main's two tiles (no One tap in the first list item).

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
