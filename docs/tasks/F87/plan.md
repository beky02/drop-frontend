# F87 — plan

**Auto-approved** (`/task F87 auto`, lane B, chain mode). The lead's scope step is skipped: the PM's spec already carries
the size (S), the panel (spec-verifier, quality-reviewer, design-match) and the owner's decision ("Number-only line").

## Understanding
The guest Home ends with a sign-up card. The owner compared it with the Final board (`docs/tasks/F85/design/V3GuestFinal.dc.html`,
"Final call", default `white` theme) and found three things missing: the DROP drop mark (64 px, −12°, top right on the
glow), the line under the headline, and "Sign up free" with an arrow after the words. This task redraws the card from the
board's `th.fc*` styles and `t` copy, with the owner's number-only line (the design's `finalSub` less the sign-in methods
phase 1 doesn't offer) and two tiles ("One tap" waits for Telegram, F82). The pill keeps F83's threshold rule.

## Doc conflicts and decisions
No conflict needs the owner: the copy is the owner's (spec), the rest is the board. Decisions and assumptions:
- **D1, the line:** en "Sign up in a minute with your number. No password, ever."; am derived by a script from the
  board's am `finalSub` with "በtelebirr፣ በTelegram ወይም " cut, checked codepoint by codepoint against the source and equal
  to the spec's line (ends "የይለፍ ቃል በጭራሽ የለም።"). New key `home.finalSub`.
- **D2, two tiles:** the board's three columns hold three tiles; with two, two columns at the board's 10 px gap (as F77),
  so neither tile is a third wide with an empty third beside it.
- **D3, Amharic headline:** the board's am 30 px keeps, its line-height 40 becomes 45 (≥ 1.5, design-spec §2.2, CLAUDE.md
  rule 8), as F85's hero did. En 36/40, −0.8 px, weight 800 (the hero's `font-extrabold`).
- **D4, the arrow:** the kit Button draws an icon only before its label; the arrow goes inside the label after the words.
  No kit change (the kit is in every route's first load).
- **D5, icons from the board:** the tag's sparkle, the two tiles' icons, the arrow and the drop mark are drawn from the
  board in `final-card.tsx` (Home's lazy lower chunk). Sparkle, KeyOff and List leave `icons.tsx`: only the final card
  used them (outside `owns`, Home's own file, see Files). No app drop-mark component exists to reuse (the auth logo and
  the header draw the same path inline, with the wordmark).
- **D6, measures off the 4-pt scale inline:** the card's padding 22/18/18, radius 28 and shadow, the glow's place, the
  tiles' 18 px top margin, the tag's 0.6 px tracking, 38 px tiles, 19/18/14 px icons, the 7 px dot: inline styles, as
  F77/F85 did, so the stylesheet every route loads gains no utility (the 290 kB gate).
- **D7, glow colour:** the app's `--glow-mint` (0.28 → 68 %) at the board's size and place (170 px, right −36, top −30),
  not the board's 0.30 → 70 %: the one mint glow token.
- **D8, the gap above the card** stays the page's 32 px (the vote card above uses it too); "anything else on Home" is out.
- **D9, the pill's dot is static:** the board's `v3s-blink` is the hero's loop (`hero/loop.ts`, its own chunk); importing
  it into the lower chunk is a chunking change the spec doesn't ask for. Follow-up if the owner wants it.
- **D10, the tag** is 12 px in en (`text-micro`), 13 px in am by the token (rule 8), 28 px tall (`h-pill-h`).
- **D11, the headline at 800 (design-match D4):** design-spec §2 item 3 keeps 800 for clock digits and prize amounts;
  the V3 boards draw their headlines at 800 (`h2Style`), and F85's hero headline already ships at 800 by its spec. This
  card follows the board and the hero, so Home's two big headlines match. Listed for the owner: if 800 is wrong for
  headlines, both change together (the hero and this card), not one.
- **D12, the Amharic first line beside the mark (design-match D1):** the drop's tip touches the tops of the last glyphs
  of "ለመጨረሻው ንክኪዎ" by 2–3 px; the text paints over the mark and reads in full. The board places both the same way
  (its 40 px line-height puts the glyphs 2.5 px higher, so it touches at least as much). Kept as the board.

## Design
No API, live, money or contract change. `FinalCard({ live })` as today: `live` from the guest Home's live list,
`stillToPlay` rows, `registeredCount` summed for "N bidding", `useShowsCount()` (F83) for the threshold. Copy:
`home.tag`, `finalA`, `finalB`, new `finalSub`, `f2`, `f2s`, `f3`, `f3s`, `cta`, `livePill`, `launch.livePill`. No ETB
amount. The button stays the kit's `primary` link to `signInHref()` through `ShellLink`.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| Final · Guest home | `/` guest | the lower half: the final card with one drop live, with the count (the mock's 1,284 is at or above the threshold of 50), and the footer | `e2e/home.spec.ts` `reachGuest(…, "guest-lower")` | `home-guest-lower-en/am` |
| Final · Guest home | `/` guest | the card itself in view (added: `guest-lower` cuts its top under the header in am; in en the scroll stops at the page's end, so its picture equals `guest-lower`'s) | `reachGuest(…, "guest-final")` scrolls the card under the header | `home-guest-final-en/am` |

## Files
- `apps/miniapp/src/features/home/final-card.tsx`: the card as the board (mark, line, tiles, button, pill).
- `apps/miniapp/src/features/home/final-card.test.tsx` (new): AC1's unit tests.
- `packages/i18n/src/messages/home/en.json`, `am.json`: `finalSub` (scripted).
- `apps/miniapp/src/features/home/icons.tsx` (**outside owns**): drop Sparkle, KeyOff and List, used only by the final
  card, now drawn from the board in it.
- `e2e/home.spec.ts`: a `guest-final` state (added: `guest-lower` cuts the card's top in am).
- `docs/tasks/F87/plan.md`, `report.md`, `spec.md`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `final-card.test.tsx` "the number-only line, en" / "…, am" | the exact strings, nothing about telebirr or Telegram |
| 1 | "two tiles: No password and Nothing hidden, no One tap" | two list items, their copy |
| 1 | "Sign up free, then its arrow" | the link's label text comes before the arrow's svg |
| 1 | "the drop mark is hidden from screen readers" | the 64 px mark inside an `aria-hidden` element |
| 1 | "the pill: the count at or above the threshold, none under it" | `display.minPlayersToShow` from the cache |
| 1 | `home-screen.test.tsx` (kept) guest body + launch mode | the card in the page, still no Telegram |
| 2 | `e2e/home.spec.ts` `home-guest-final-{en,am}`, `home-guest-lower-{en,am}` | `checkScreen()` at 360 × 800 |
| 3 | final `pnpm verify` | the gate |

## Risks
- Money, live, privacy: none touched. Bundle: the card is in the lazy lower chunk; inline styles add no shared CSS;
  three icons leave `icons.tsx` (first load can only shrink). Size-limit checked.
- a11y: the mark and glow `aria-hidden`; the arrow's svg `aria-hidden` (the link's name stays "Sign up free"); am ≥ 13 px.
- Amharic overflow at 360: the headline's first line beside the mark; checked on the am screenshot.

## Out of scope
The One tap tile and the telebirr/Telegram line (F82); the mint/cream themes; the pill's blink (D9); anything else on Home.

## Sub-tasks
None (size S).
