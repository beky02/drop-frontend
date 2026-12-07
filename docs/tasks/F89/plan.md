# F89 plan — the sign-up card's third tile, One tap

**auto-approved** (chain mode, lane B; the PM's brief, 7 Dec 2026). The lead's scope pass is skipped: the PM wrote this
spec today (eaf33572) and owns the board in lane mode; the scope pass would rewrite README's Next up, which a lane
session doesn't touch. Size S, as the spec says.

## Understanding
The owner (7 Dec 2026) asked for the board's first tile back: "lets add it with one tap with telegram or telebirr". F87
left it out by their 6 Dec "Number-only line" call. The guest Home's sign-up card (`final-card.tsx`) gets the third
tile, first of three, as `docs/tasks/F85/design/V3GuestFinal.dc.html` draws it (lines 318–334): the hand icon at 19 px
in the 38 px tile, "One tap" over "telebirr or Telegram", and the grid at three equal columns, 10 px apart. The line
above the tiles stays number-only; nothing about sign-in changes (telebirr login stays flagged off, Telegram is F82).

## Doc conflicts and decisions
No conflict between sources: the owner's 7 Dec words replace F87's D2 (two tiles) for the tile only.
- **D1, copy from the board by script:** en `f1`/`f1s` from line 491, am from line 527, written into Home's messages and
  the tests by a script that reads the board, then compared codepoint by codepoint with it. No Amharic typed by hand.
- **D2, the grid:** `grid-cols-3 gap-s-4` (10 px, the board's gap). `grid-cols-3` already ships (sign-in sheet, Me,
  practice), so the shared stylesheet gains no utility (the 290 kB gate).
- **D3, the icon:** the board's hand (line 320's three paths) as a local constant beside KEY_OFF and LIST, through the
  card's own `Glyph` at 19 px; nothing added to the kit's icons.
- **D4, the line's tests narrow to the line:** F87's two line tests also said the whole card has no "telebirr" or
  "Telegram". The tile now names both by the owner's call, so that check goes (review Q1: on the line it couldn't
  fail; the line's exact string assertions, which stay, are the guard). `home-screen.test.tsx`'s guest body test (F87
  D7's "no Telegram") now checks the card has three tiles (review Q2; the copy stays in the card's test). That file is
  outside `owns`; it is the only test that reads the card in the page, and it goes red without the change (see Files).
- **D5, Amharic fit at 360 px (rule 8):** the card is 328 px wide (16 px page gutters), 292 px inside its 18 px padding,
  so each column is (292 − 2 × 10) / 3 ≈ 90 px. Titles stay `text-caption` bold (13 px; am line-height 20 px from the
  `[lang|="am"]` tokens) and subs `text-micro` (en 12/16 as the board; am 13/20 by the token). No size or line-height
  is lowered for the third column. Labels that don't fit wrap onto more lines (en "telebirr or / Telegram"; the am subs
  on two or three lines); each tile is a top-aligned flex column, so the three icons and titles line up at the top and
  the card's rhythm (18 px above the tiles, the button 16 px below) holds; the card just grows by the extra lines. Every
  word in the six labels is shorter than 90 px at its size, so nothing breaks mid-word or overflows; checked on the am
  and en screenshots. The `guest-final` e2e state already proves the whole card fits between the header and the nav.
- **Assumption:** the screenshots in `e2e/screenshots/` are local (gitignored); "retake them" means re-running the guest
  Home screens after merging main before the final verify.

## Design
No API, query, MSW, live, money or route change. `FinalCard` renders a third `Feature` first:
`<Feature icon={<Glyph size={19}>{HAND}</Glyph>} title={t("f1")} sub={t("f1s")} />`. i18n keys added: `home.f1`,
`home.f1s` (en and am), before `f2`. The comments in `final-card.tsx` and its test that say "One tap waits for
Telegram" are rewritten.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| Final · Guest home | `/` (guest) | the final card whole, three tiles | `e2e/home.spec.ts` `reachGuest(…, "guest-final")` | `home-guest-final-{en,am}.png` |
| Final · Guest home | `/` (guest) | the lower half with the card | `reachGuest(…, "guest-lower")` (retaken; the card above the footer) | `home-guest-lower-{en,am}.png` |

The other guest states (`guest`, `guest-nowinners`, `guest-empty`, `kits`) are retaken by the same spec; the card is
below their fold.

## Files
- `apps/miniapp/src/features/home/final-card.tsx`: the hand icon, the One tap tile first, three columns, the comment.
- `apps/miniapp/src/features/home/final-card.test.tsx`: three tiles in order, en and am exact; the line tests' card-wide
  "no telebirr" check onto the line (D4).
- `packages/i18n/src/messages/home/en.json`, `am.json`: `f1`, `f1s` (by script, D1).
- `apps/miniapp/src/features/home/home-screen.test.tsx` (**outside owns**, D4): the guest body test's "no Telegram" on
  the card becomes "the line is number-only, One tap is there". Lane A's F88 doesn't touch it (`git diff main...task/F88-flat-nav --stat`).
- `e2e/home.spec.ts`: only if the `guest-final` state needs a wait for the third tile (expected: none).
- `docs/tasks/F89/*`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `final-card.test.tsx` "three tiles in the board's order, en" | One tap / telebirr or Telegram, No password …, Nothing hidden …, exact |
| 1 | `final-card.test.tsx` "three tiles in the board's order, am" | the board's am strings (by script), exact, same order |
| 1 | `final-card.test.tsx` "the number-only line …, en" / "…, am" | the line's exact string, unchanged; no telebirr/Telegram in it |
| 1 | `home-screen.test.tsx` guest body | the card in the page: the line still number-only, One tap present |
| 2 | `e2e/home.spec.ts` `home-guest-final-{en,am}`, `home-guest-lower-{en,am}` | `checkScreen()` (axe, overflow, Amharic sizes) green; screenshots vs the board |
| 3 | final `pnpm verify` | the gate |

## Risks
- Money, live/clock, privacy, security: none touched.
- Accessibility: the hand icon `aria-hidden` like the others; the list gains one `li`; am ≥ 13 px by the tokens.
- Amharic overflow: D5; `checkScreen()` checks overflow and sizes; the am screenshot is looked at.
- Bundle: one svg constant and two keys; `/` was 288.31 kB after F87 (gate 290). Checked with `pnpm size`.
- Lane A (F88) also changes the guest Home's screens (the nav): main merged in before the final verify; screens retaken.

## Out of scope
The line above the tiles; any sign-in change (telebirr login flag, Telegram F82); the card's other parts; anything
else on Home.

## Sub-tasks
None.
