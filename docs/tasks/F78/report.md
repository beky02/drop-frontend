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
| hero unit tests | PASS, 38 after the review fixes (pick-slides 10, hero 28) | `pnpm vitest run src/features/home/hero` |
| Home unit tests | PASS, 110 | `pnpm vitest run src/features/home` |
| `pnpm check` | PASS (unit mini-app 135 files, ui 20 files / 431 tests…; it showed the hero throwing in F77's guest Home tests: jsdom's missing `matchMedia`, stubbed in `src/test/setup.ts`, 140 Home/shell/tour tests green after) | `pnpm check` |
| build (live) | PASS | `pnpm build` |
| size-limit | PASS: `/` **286.72** (main 285.73: +0.99, the hero's copy and placeholder; the hero itself is a lazy chunk), `/drop` 289.43 (289.37), `/drop/live` 289.64 (289.59), `/drop/wait` 285.90 (284.97: the `home` copy), `/me` 286.88, `/me/drops` 279.76 (280.87). With the hero in the first load `/` was 292.79 | `pnpm size` |
| hero e2e | PASS, 14 (AC3 en + am, 12 screens) | `playwright test --project=static e2e/home-hero.spec.ts` |
| area e2e | PASS, 161 (home, api-calls, shell, acceptance, auth, back, legal) | `playwright test --project=static …` |
| final `pnpm verify`, run 1 (0beca61c, main 9c172b06…ce9474ed in; under the lock, AC power) | **PASS**: check (unit mini-app 2,307, api 1,759, ui 507, live 268, core-ts 187, practice 137, config 59, i18n 37, telebirr 15; golden; keys), build, size (`/` **286.65**, `/drop` 289.41, `/drop/live` 289.63, `/drop/wait` 285.83, `/me` 286.86: every route under 290), e2e live **106 passed**, static **1,055 passed**, dev **2 passed**, no flaky | `pnpm verify` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | PASS | `hero.test.tsx` "the hero's motion (F78 AC1)", 15 tests on fake timers |
| 2 | PASS | `pick-slides.test.ts`, 10 tests (one per rule) |
| 3 | PASS | `e2e/home-hero.spec.ts` "AC3: Sign up free never moves" (en, am): one y over the four slides, every slide the same height |
| 4 | PASS | `hero.test.tsx` "the hero for a screen reader (F78 AC4)" |
| 5 | PASS | `home-hero-{mix,winner,poster,live,nolive,one}-{en,am}` with `checkScreen()` |
| 6 | PASS | `e2e/api-calls.spec.ts` unchanged and green (signed out: `/config` 1, `/drops` 2, `/winners` 1); `pnpm verify` green, `/` 286.65 kB |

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

## What changed
- The guest Home's hero: the slides today's reads allow (mix, winner, poster, live), picked on the client by the
  handoff's rules, in their own chunk under `features/home/hero/`.
- The handoff's motion and interaction: 6 s, a forward loop through a copy, dots in step, swipe, dots, arrows, the
  pauses and the 3 s restart, reduced motion, one height for every slide.
- No guest clock, no made-up receipt split, the drop's own fee, `/config`'s max; the hero's copy in `home.hero` (en, am).
- A `matchMedia` stub in the unit-test setup.

## Review findings
One pass: spec-verifier, quality-reviewer, design-match, live-clock-reviewer (the spec's panel). No BLOCKER.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 / L4 | spec (MAJOR), live-clock (MINOR) | MAJOR | the poster's pill said "{name} · final seconds" of a live (or paused) drop: a time state a guest has no data for | fixed: "{name} · Live now" (`home.liveNow`), `tLive` dropped until Q1; test "poster: a live drop is named with Live now…" red, then green |
| L1 / Q1 | live-clock, quality | MAJOR | fewer slides while a later one shows (the live drop ended, the winner aged out) froze autoplay for good: `position` stayed out of range | fixed: back to slide 1 during render, the timers from a slide that exists; test "fewer slides while a later one shows…" red, then green |
| L2 / Q2 | live-clock, quality | MAJOR | on Android a dot tap's focus (made after the finger lifts) counted as keyboard focus and paused the hero until another tap | fixed: focus within 1 s of a pointer is a tap's; test "a tap's focus on a dot…" red, then green |
| L3 | live-clock | MINOR | a spring-back during a move kept the move's 0.96 s timer: the neighbour hid mid-spring | fixed: a move counter restarts the timer for each move |
| Q3 | quality | MINOR | after a touch drag, the next keyboard or screen-reader click was swallowed once | fixed: a click with `detail` 0 is never a drag's |
| Q4 / L5 | quality, live-clock | MINOR | a mouse press released outside the hero left it paused | fixed: a mouse leaving with no button down ends the press |
| Q5 | quality | MINOR | every pointermove re-rendered every slide | fixed: `SlideContent` memoised |
| Q9 | quality | MINOR | a test's `Element.prototype.animate` stub outlived it | fixed: removed in `afterEach` |
| perf note | live-clock | note | the loops ran on hidden slides and the copy | fixed: loops only on the slide being read |
| D1 | design | MINOR | the live card kept the board's 240 px without its clock: blank space, and the tallest slide set every slide's height | fixed: the card as tall as its content |
| D2 | design | MINOR | the poster's glow cut off at the hero's edge with one slide | fixed: a 220 px glow that fades out inside the slide |
| D4 | design | MINOR | the placeholder reserved 404 px, not the dot row | fixed: 404 + 12 + 48; one shift at first load remains when the real height differs (recorded) |
| D3 | design | MINOR | raw hex for the winner strip and the phone art | recorded as plan D26 (FRONTEND §1's colour, no token; a token would load on every route) |
| S2 | spec | MINOR | the plan's AC2 row named a "max 5" test | fixed in the plan: max 5 can't be reached until Q3 |
| S3 | spec | MINOR | the report's final verify row empty | filled at the end |
| S4 | spec | MINOR | "took … home" is said of every win, a forfeited one too (the contract can't tell them apart) | follow-up: the owner's copy call or a contract field (asks) |
| D5 | design | MINOR | "took a LG 55" TV home": the handoff's "a" before a vowel sound | follow-up: the owner's copy call (asks) |
| Q6 | quality | MINOR | one hero render a minute for the winner window | rejected: one render a minute is negligible; the memo keeps the slides' trees during drags |
| Q8 / L6 | quality, live-clock | MINOR | no unit test of HeroData (pending, a failed read) or LazyPart's failed chunk; race tests | partly fixed (unmount leaves no timer, shrink, tap focus); HeroData's states: follow-up |

Notes: the money reviewer wasn't on the spec's panel; the money lines are covered by tests (the drop's own fee, a free
drop's none, the total and the bids from `/winners`, the max from `/config` or nothing). WCAG 2.2.2 (a pause control for
autoplay over 5 s): focus and hover pause it, as the handoff specifies; an explicit pause button would be a design
addition (follow-up).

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
- HeroData's own tests: the placeholder while a read is pending; a failed `/winners` or `/config` removing only its
  slides; a failed chunk leaving Home (LazyPart).
- Copy for the owner: "took a {product} home" before a vowel sound, and for a forfeited win (or a contract field that
  tells a forfeited win apart).
- A pause button for autoplay (WCAG 2.2.2), if the owner wants one beyond focus and hover.
- Q1 (a guest's clock) and Q2 (the receipt split, players): the slides' clock with its `cAria` label, and the receipt
  row, as the spec's note says.
- Q3: the kit slide and the mix's kit strip.
