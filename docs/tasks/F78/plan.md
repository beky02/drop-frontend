# F78 plan: the hero slides on the guest Home

Auto-approved (chain mode, lane A; the PM's brief of 5 Dec 2026). The lead's scope pass was skipped: the PM wrote this
spec and its review panel today and asked for lean usage (the owner's "less testing").

## Understanding
A guest opening `/` sees V3's moving hero above Sign up free: the slides today's data allows (mix, winner, poster, live;
kits wait for Q3), 6 s each, looping forward through a copy of slide 1, with dots that grow in step. They can swipe, tap
a dot or pause it (touch, hover, focus, off-screen, hidden tab, the sign-in sheet), and it restarts 3 s after release.
All slides share the tallest slide's height, so the button below never moves. Everything shown comes from what Home
already reads (the two lists, `/winners`, `/config`); a guest gets no clock (the owner's Q1 call) and no made-up receipt
split (Q2).

## Doc conflicts and decisions
None needs the owner: each is settled by `docs/v3/plan.md` (the PM's rules and the owner's calls) or is a technical call.

- **D1, which slides (BACKEND §4 on the client):** mix, winner, poster, live, in FRONTEND §3.1's order; kit slides and the
  mix's kit strip are left out (Q3). Max 5 (we have at most 4). Nothing live: winner, poster. One slide: no autoplay, no
  dots. None: the hero hides and the button row stays.
- **D2, the live drop:** the live list's drop with the most players (`registeredCount`), ties by list order; ended rows
  (`stillToPlay`) left out and the lists merged as Home's list does (a drop in both: the live copy wins).
- **D3, the eligible winner (V3-3):** the first `/winners` row (newest `closedAt` first, the contract) that closed in the
  last 7 days and whose prize is worth ≥ ETB 5,000 (`referencePriceSantim ≥ 500000`; null fails). Now is the phone's
  minute: the hero is a guest's only, and a guest has no socket, so no server offset (F77 D10; F83 brings one). The strip's "took … home" is said of
  every listed win: the contract doesn't tell a forfeited win from one not delivered yet (the Winners page lists them
  alike).
- **D4, the poster's pill:** names a drop, the live or the next. With a live slide beside it, another drop when one
  exists (the second live drop, else the next upcoming), else the live one ("don't reuse the same drop in neighbouring
  slides"). Nothing live: the next upcoming. No drop: no pill. The pill reads "{name} · {when}": a running drop's when is
  `home.liveNow` ("Live now"), an upcoming one's the cards' date line (no new words). Not the board's `tLive` ("Galaxy
  A17 · final seconds"): a guest has no clock to back "final seconds" (Q1; review S1). Q1's follow-up can bring it back.
- **D5, no clock for a guest (the owner, Q1):** the mix card and the live slide show LIVE and the bidding count; the big
  clock and "LEFT ON THE CLOCK" are not drawn. The live slide's LIVE pill takes the clock's place.
- **D6, the winner slide until Q2:** no "ETB 10 entry + 5 bids" split and no "980 players". `wWhen` reads "Won on
  {date}" with the app's day (`lib/addis-date.ts`: "Dec 4" in English, the Ethiopian "ኅዳር 25" in Amharic, as H2's and
  I2's days; the board's English "Hidar 15" is a sample); the strip's day is Today or Yesterday (`common.dateToday`,
  `dateYesterday`: the app's "ትላንት", where the board's string has "ትናንት") or that date. The receipt row reads "{n}
  bids" (`dropCard.bids`) and the total (`winnerSpentSantim`). No phone line: the board draws none, so nothing is
  masked (rule 9 holds).
- **D7, headlines that say "phone":** `wH1a` ("A new phone") and `cH1` ("This phone goes home…") only for a `PHONE`
  prize. Otherwise the winner headline's first line is the product's name ("LG 55" TV / for ETB 38.") and the live slide
  has no headline (its eyebrow and card name the drop). No new copy.
- **D8, "ETB 10 to join":** from the slide's own drop (`entryFeeSantim`, rule 7: the line sits on that drop's card); a
  free drop leaves the sentence out. `mSub` and `cSub` are kept as their literal sentences: the rule sentence and the fee
  sentence ("ETB 10 to join." / "ለመቀላቀል ETB 10።") are separate keys.
- **D9, "nobody ever spends more than ETB 168":** `/config` `defaultDrop.maxSpendSantim` (the owner's "keep it, default
  terms"); no answer, no line.
- **D10, one shared height:** all slides sit in one CSS grid row (`grid-auto-flow: column`, each column the viewport's
  width), so the row is the tallest slide's height at this width, language and font, worked out again by the layout on
  font load, resize and a language change with no measuring script; each slide centres its content. The track moves by
  `translateX(-100% × index)` as the handoff says.
- **D11, timing:** hold 5,040 ms, move 960 ms with `cubic-bezier(.7, 0, .3, 1)` = 6 s a slide, on timers. The track's
  transform and transition are set as style properties at run time (CSSOM): the hero renders only on the client for a
  settled guest, so no `style` attribute reaches the exported HTML (`style-src-attr 'none'`, deploy/nginx/render.mjs).
- **D12, the loop:** after the last slide the track moves on to the copy of slide 1 (`aria-hidden`, `inert`), then
  jumps back to slide 1 with no transition when the move ends (a timer, not `transitionend`).
- **D13, dots:** one button per slide, labelled "2 of 4" (the story counter's copy) with `aria-current` on the active
  one; the visible dot stays 6 px (18 px active) and its width and colour transition with the move (the handoff's own
  table; everything else animates transform and opacity). Each button is 48 × 48 px: CLAUDE.md rule 10 and
  checkScreen()'s target check, over the handoff's 24 px minimum, so the visible dots sit 48 px apart (the board: 12 px)
  and the row is 48 px tall. The dots are also the keyboard's way in (the poster has no link): arrows work once one has
  focus.
- **D14, pauses:** pointer down, hover (a mouse inside), focus inside, the hero off screen (IntersectionObserver), a
  hidden page, the sign-in sheet open (`?sheet=signin`). When the last pause ends, the next move starts 3 s later, from
  the current slide. Off-screen slides are `aria-hidden` and `inert`, so Tab reaches only the shown slide's links.
- **D15, swipe:** pointer events on the viewport; the track follows the finger (`touch-action: pan-y` keeps vertical
  scrolling); 40 px or a flick (≥ 0.4 px/ms) moves one slide, else it springs back. A swipe back from slide 1 goes through
  the copy (it reaches the last slide without rewinding). Left/right arrows move slides while focus is inside.
- **D16, reduced motion:** no autoplay, no micro-animations, slide 1 shown with dot 1; dots, swipe and arrows switch at
  once (no transition).
- **D17, micro-animations:** the live dots' blink (1.2 s), the 0:03 chip's pulse (1 s), the poster phone's float and tilt
  (3.2 s), with the Web Animations API on transform and opacity, started only with motion on. An inline `<style>` is
  blocked by the CSP (`style-src 'self'`), and keyframes in packages/ui/styles.css would load on every route.
- **D18, loading and failures:** until the lists, `/winners` and `/config` have answered (or failed), a skeleton of the
  board's 404 px; then the slides (one shift at first load). A failed read only removes the slides it feeds: the poster
  needs no data, so the hero and Sign up free always work (FRONTEND §9).
- **D19, the size gate:** measured with the hero in `/`'s first load; if `/` passes ~289 kB it moves to its own chunk
  (no module another route's first load shares, the F77 chunking lesson). No carousel library.
- **D20, copy:** the hero's keys in a nested `hero` object in `home/en.json` and `home/am.json` (their own block for the
  merge with lane B), pasted from `strings/*.json`, sample values replaced by placeholders. Reused: `home.bidding`
  ("1,284 bidding"), `common.ethMonth.*`, the date line.
- **D21, `cAria` without a clock (changed in implementation):** no label on the cards. `cAria` stands in for a clock that
  would talk every second; a guest's card has none, and axe's label-in-name rule (WCAG 2.5.3) needs the visible text
  ("LIVE · 1,284 bidding · Galaxy A17 · worth ETB 35,000") inside a label, so the visible text is the name. Q1's
  follow-up, which adds the clock, adds `cAria` with it.
- **D22, "1 person bidding":** the eyebrow's English plural (one/other), as F77 D17 did for the live pill; Amharic has
  one form.
- **D24, Amharic headlines at line-height 1.5:** CLAUDE.md rule 8 and checkScreen() hold every Amharic text to 1.5;
  the board's Amharic headlines are tighter (28/38, 25/34, 36/46). Ours: 28/42, 25/38, 36/54, so the Amharic hero is
  taller than the board's.
- **D26, inline colours (review D3):** the winner strip's `#FFFBEA` and its `#F3E3B0` line (FRONTEND §1 names the strip
  colour; packages/ui has no token for it, and a new one would load on every route) and the poster phone's illustration
  palette (the board's SVG) are inline in `slides.tsx`. Everything else uses tokens.
- **D25, slides at rest off screen are not drawn:** a slide neither shown nor moving nor dragged has `visibility:
  hidden` (as well as `aria-hidden` and `inert`). checkScreen() counts text outside a clipping box as cut off, and a
  hidden slide can't be tabbed to or read. A move or a drag draws them all until it ends.
- **D23, counts below 50 (V3-1):** shown as the list gives them, as F77's cards do: the server's `null` count (B33)
  lands with F83.

## Design
- **Reads (no new ones):** `HomeScreen`'s two lists (passed down as today), `useWinners` (the winners strip's query,
  shared by key) and `useDefaultDrop` (the ticks row's). No socket for a guest.
- **`hero/pick-slides.ts`** (pure): `pickSlides({ live, upcoming, winners, nowMs })` → `HeroSlide[]` (`mix`, `winner`,
  `poster`, `live`), D1–D4.
- **`hero/use-carousel.ts`:** `{ pos, animated, drag }` over `count` real slides plus the copy; autoplay timers (D11,
  D12), pauses (D14), `goTo`, `next`, `prev`, pointer handlers (D15), keys, reduced motion (D16). Returns the shown index
  and what the track and dots need.
- **`hero/use-pauses.ts`:** the outside pauses: IntersectionObserver, `visibilitychange`, the sheet in the URL.
- **`hero/slides.tsx`:** `MixSlide`, `WinnerSlide`, `PosterSlide`, `LiveSlide` (the board's sizes and colours; tokens where
  packages/ui has them, `HL_MINT` and `GLOW_MINT` from card-parts); `hero/loop.ts` the WAAPI loops (D17).
- **`hero/hero.tsx`:** `Hero({ live, upcoming, deps })`: the reads, the pending skeleton, `pickSlides`, the region, the
  viewport and track (grid, D10), the slides (group, "2 of 4", aria-hidden + inert off screen), the dots.
- **`guest-home.tsx`:** `HeroSlot` mounts `Hero` (in its own `<Suspense>` for `useSearchParams`).
- **Links:** the live card → `detailHref(drop)`; the winner card and strip → `dropHref("/drop/result", …)`; the poster →
  nothing.
- **Money shown:** the prize worth (`referencePriceSantim`), the winner's total (`winnerSpentSantim`), the join fee (the
  drop's `entryFeeSantim`), the max (`defaultDrop.maxSpendSantim`); all through `useFormatEtb`.
- **i18n keys (en + am), `home.hero.*`:** `carL`, `of`, `mH1a`, `mH1b`, `mSub` (rule), `fee`, `mWin1`, `mWin2`, `wH1a`,
  `wH1b`, `wWhen`, `wTag`, `worth`, `wHonest`, `tH1a`, `tH1b`, `tNext`, `tSub`, `cEyebrow`, `cH1`, `cSub`
  (rule); the bids from `dropCard.bids`.

## Screens and states
| frame | where | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V3 Guest home (hero slides) | `/` guest | slide 1 mix (live card, winner strip) | mock db as is; dot 1 | `home-hero-mix-{en,am}` |
| same | `/` guest | slide 2 winner | dot 2 | `home-hero-winner-{en,am}` |
| same | `/` guest | slide 3 poster (pill names a drop) | dot 3 | `home-hero-poster-{en,am}` |
| same | `/` guest | slide 4 live | dot 4 | `home-hero-live-{en,am}` |
| same | `/` guest | nothing live (winner, poster) | live drops deleted from the mock db | `home-hero-nolive-{en,am}` |
| same | `/` guest | one slide (poster alone, no dots) | live drops and results deleted | `home-hero-one-{en,am}` |

## Files
- `apps/miniapp/src/features/home/hero/pick-slides.ts` (+ `.test.ts`): the picking rules.
- `apps/miniapp/src/features/home/hero/use-carousel.ts`: timing, loop, pauses, swipe, keys, reduced motion (tested
  through `hero.test.tsx`).
- `apps/miniapp/src/features/home/hero/use-pauses.ts`: off-screen, hidden page, the sheet.
- `apps/miniapp/src/features/home/hero/loop.ts`: the micro-animations (WAAPI).
- `apps/miniapp/src/features/home/hero/slides.tsx`: the four slides.
- `apps/miniapp/src/features/home/hero/hero.tsx` (+ `hero.test.tsx`): the region, track, dots, loading.
- `apps/miniapp/src/features/home/hero/test-data.ts`: the tests' contract-shaped drops and winners.
- `apps/miniapp/src/features/home/guest-home.tsx`: `HeroSlot` mounts the hero.
- `packages/i18n/src/messages/home/en.json`, `am.json`: the `hero` block.
- `e2e/home-hero.spec.ts`: AC3 (the button's y on every slide), AC4 in the browser, AC5 screens, AC6 reads.
- `apps/miniapp/src/test/setup.ts` (outside `owns`, test-only): a `matchMedia` stub (motion on). jsdom has none, so the
  kit's `useReducedMotion` threw inside every guest Home test and `LazyPart` hid the hero there.
- `docs/tasks/F78/V3Slides.dc.html`: the design canvas's slides board (the owner's artifact), for the design review.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `hero.test.tsx` "the hero's motion (F78 AC1)": "6 s a slide…", "always forward…", "the dots in step…", "a touch pauses it…", "a mouse over it…", "keyboard focus inside…", "off screen, a hidden page or the sign-in sheet…", "a swipe of 40 px…", "a quick flick…", "a swipe back from slide 1…", "reduced motion…", "with motion on…", "one slide: no autoplay and no dots", "no slide: no hero" | fake timers: the track's transform, transition and the active dot at each step |
| 2 | `pick-slides.test.ts`: one test per rule (live + winner, nothing live, no eligible winner (old, cheap), empty winners, the most players, the poster's pill). Max 5 can't be reached with today's four kinds (it waits for Q3's kit slide) | pure function |
| 3 | `e2e/home-hero.spec.ts` "the button below never moves" (en, am) | the Sign up free button's y on every slide, by dot taps |
| 4 | `hero.test.tsx` "the hero for a screen reader (F78 AC4)" | region, roledescription, "2 of 3", one group in the tree, the copy and off-screen slides `aria-hidden` + `inert`, no live region |
| 5 | `e2e/home-hero.spec.ts` screens with `checkScreen()` | the rows above |
| 6 | `e2e/api-calls.spec.ts` (F75's per-endpoint budgets, signed out) unchanged, green; `pnpm verify` | reads and the gate |

## Risks
- **Money:** amounts only from the API (`formatEtb` at render); no split invented (D6); the fee from the drop (D8).
- **Live/clock:** no clock at all for a guest (D5); the timers are the carousel's own (not a clock); one timer at a time,
  cleared on unmount and pause.
- **Privacy:** no phone shown (D6); nicknames as `/winners` gives them.
- **Accessibility:** one visible slide to a screen reader, off-screen slides inert, dots labelled, no live regions,
  48 px card links, reduced motion.
- **Bundle:** D19; WAAPI over CSS; no new Tailwind utilities beyond existing tokens; no kit changes.

## Out of scope
Kit slides and the kit strip (Q3); a guest's clock (Q1); the receipt split and players (Q2); server-picked order and
admin; analytics; launch mode (F83).

## Sub-tasks
None (one feature folder, ~1,000 lines with tests).
