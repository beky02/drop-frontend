# F78 report: the hero slides on the guest Home

## Review brief
- **Picking (pure):** `features/home/hero/pick-slides.ts` — mix, winner, poster, live from the two lists and `/winners`
  (BACKEND §4 on the client, plan D1–D4); kits wait for Q3.
- **Motion:** `hero/use-carousel.ts` (6 s = 5.04 s hold + 0.96 s eased move, forward through a copy of slide 1, pauses
  for touch/hover/keyboard focus, 3 s restart, swipe/flick, arrows, reduced motion) and `hero/use-pauses.ts` (off
  screen, hidden page, `?sheet=signin`); `hero/loop.ts` the micro-animations on the Web Animations API (D17).
- **Slides and region:** `hero/slides.tsx` (the four slides, every number from the API, no guest clock, no receipt
  split), `hero/hero.tsx` (one grid row = one height, D10; region/group/"2 of 4", off-screen slides `aria-hidden` +
  `inert` + undrawn at rest, D25; 48 px dots, D13), `hero/placeholder.tsx`.
- **Mount:** `guest-home.tsx` `HeroSlot` loads the hero as its own chunk behind `LazyPart` (the 290 kB gate, D19).
- **Copy:** a `hero` block in `home/en.json` and `home/am.json`, generated from `strings/*.json` by script (no Amharic
  retyped).
- **Where the risk is:** the timers (one at a time, restart rules), the swipe through the copy, the chunk split.
- **Decisions:** plan D1–D25, auto-approved (chain mode). None needed the owner.
- **Not done:** kit slides and strip (Q3), a guest's clock (Q1), the receipt split and players (Q2), analytics, V3-1's
  count threshold (F83).

## Automated gate
| check | result | command |
|---|---|---|
| hero unit tests | PASS, 34 (pick-slides 10, hero 24) | `pnpm vitest run src/features/home/hero` |
| Home unit tests | PASS, 110 | `pnpm vitest run src/features/home` |
| `pnpm check` | PASS (unit mini-app 135 files, ui 20 files / 431 tests…; it showed the hero throwing in F77's guest Home tests: jsdom's missing `matchMedia`, stubbed in `src/test/setup.ts`, 140 Home/shell/tour tests green after) | `pnpm check` |
| build (live) | PASS | `pnpm build` |
| size-limit | PASS: `/` **286.72** (main 285.73: +0.99, the hero's copy and placeholder; the hero itself is a lazy chunk), `/drop` 289.43 (289.37), `/drop/live` 289.64 (289.59), `/drop/wait` 285.90 (284.97: the `home` copy), `/me` 286.88, `/me/drops` 279.76 (280.87). With the hero in the first load `/` was 292.79 | `pnpm size` |
| hero e2e | PASS, 14 (AC3 en + am, 12 screens) | `playwright test --project=static e2e/home-hero.spec.ts` |
| area e2e | PASS, 161 (home, api-calls, shell, acceptance, auth, back, legal) | `playwright test --project=static …` |
| final `pnpm verify` | (at the end) | `pnpm verify` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `hero.test.tsx` "the hero's motion (F78 AC1)", 15 tests on fake timers |
| 2 | PASS | `pick-slides.test.ts`, 10 tests (one per rule) |
| 3 | PASS | `e2e/home-hero.spec.ts` "AC3: Sign up free never moves" (en, am): one y over the four slides, every slide the same height |
| 4 | PASS | `hero.test.tsx` "the hero for a screen reader (F78 AC4)" |
| 5 | PASS | `home-hero-{mix,winner,poster,live,nolive,one}-{en,am}` with `checkScreen()` |
| 6 | PASS (reads); verify at the end | `e2e/api-calls.spec.ts` unchanged and green; the hero reads only the shared queries |

## Tests proven
Each behaviour broken once, the test seen red, restored (a script, `pnpm vitest run src/features/home/hero`):
- "6 s a slide…": `HOLD_MS` 5040 → 5000 (first stayed green: the test read the constant; now asserts 5040/960).
- "always forward…" (and 6 others): no loop copy.
- "a touch pauses it…": touch left out of the pauses.
- "off screen, a hidden page or the sign-in sheet…": the outside pauses ignored.
- "a touch… / a mouse… / keyboard focus…": the restart after a full hold instead of 3 s.
- "reduced motion…": autoplay allowed under reduced motion (first stayed green: the wrap hid it; the test now checks
  each 6 s and autoplay wraps by the slide count).
- "reduced motion…": the loops run under reduced motion.
- "the dots in step…": the first dot always active.
- "a swipe of 40 px…": the threshold 60 px (first stayed green: the swipe was a flick; the test now waits 500 ms).
- "a carousel region…": off-screen slides readable.
- "one slide: no autoplay and no dots": dots with one slide.
- "the live drop is the one with the most players…": the fewest players.
- "no eligible winner…", "an old winner…": no 7-day window; no ETB 5,000 floor.
- "the poster beside the live slide…": the poster names the live drop.
- "live: … a free drop says no fee": a free drop's fee line.
- "a prize that isn't a phone…": "A new phone" for any prize.
- "winner: … none without it": the honest line without `/config`.

## Screens
`e2e/screenshots/home-hero-<state>-{en,am}.png`, 360 × 800, each through `checkScreen()`. English with motion on,
Amharic with reduced motion (`screenUse`).

| frame | state | am | en | matches? |
|---|---|---|---|---|
| V3 Guest home (hero slides) | mix (live card, winner strip) | ✓ | ✓ | yes; no clock (D5), no kit strip (Q3) |
| same | winner | ✓ | ✓ | yes; bids + total (D6); a TV named (D7) |
| same | poster | ✓ | ✓ | yes; the pill names the next drop (D4) |
| same | live | ✓ | ✓ | yes; LIVE in the clock's place (D5) |
| same | nolive (winner, poster) | ✓ | ✓ | yes |
| same | one (poster, no dots) | ✓ | ✓ | yes |

## Deviations from the design
- No clock on the live card and the live slide (the owner, Q1): LIVE and the count.
- The winner receipt: "{n} bids" and the total, no entry split or players (Q2).
- Dots: 48 px buttons, so the visible dots sit 48 px apart (CLAUDE.md rule 10 and checkScreen()) (D13).
- Amharic headlines at line-height 1.5 (rule 8), taller than the board (D24).
- Card radius 24 (the V3 card token), where the board draws 26/28; avatars 40 px (the kit's), where it draws 38/44.
- The card's `cAria` label is not used: axe's label-in-name rule (WCAG 2.5.3) needs the visible text in the name, and
  with no clock the visible text is the label (D21, changed).
- The dates: the app's (English Gregorian, Amharic Ethiopian), not the board's English "Hidar 15" (D6).

## Contract requests
None.

## Follow-ups
- Q1 (a guest's clock) and Q2 (the receipt split, players): the slides' clock with its `cAria` label, and the receipt
  row, as the spec's note says.
- Q3: the kit slide and the mix's kit strip.
