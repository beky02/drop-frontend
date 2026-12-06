# F86 plan — the hero's dots as the design draws them

auto-approved (chain mode, lane B; the PM's brief, 6 Dec 2026).

## Understanding
The guest Home's hero (F78, F85) draws one 48 × 48 button per slide, so its dots sit 48 px apart and the row is 48 px
tall. The board (`docs/tasks/F85/design/V3GuestFinal.dc.html`, `.v3p-dot` and the `v3p-dots` row) draws them as a pure
indicator: an `aria-hidden` row of 6 × 6 dots, the shown one 18 px wide, 6 px apart, 10 px below the slides, with Sign up
free 14 px under the row. The owner chose "Dots only show" (6 Dec 2026): no dot buttons, slides change by swipe,
autoplay and, for the keyboard, the arrow keys on the hero region, which now takes focus itself. Everything else F85
built (slides, timing, swipe, pauses, reduced motion, screen-reader labels) stays.

## Doc conflicts and decisions
No conflict: the spec is the owner's decision and replaces F78 plan D13 ("one button per slide", "tap a dot").
- **D1, the row's place.** The hero's viewport keeps F85's 6 px padding above and below the slides (glyph room). The dot
  row is a padded box: 4 px above the dots (4 + the viewport's 6 = the board's 10 px from the slide), and 2 px below
  them, so Home's existing 12 px gap above Sign up free (`guest-home.tsx` `mt-s-5`, used with and without a hero) makes
  the board's 14 px. Padding, not margins: a last child's bottom margin would collapse with Sign up free's 12 px and
  give 12. `guest-home.tsx` stays untouched (outside `owns`), so the no-hero and one-slide gaps don't change.
- **D2, the region's focus ring.** The region is full bleed (`-mx-page-x`, 360 px wide at 360 px), so the kit's outer
  `focus-ring` (2 px outside) would lose its sides off screen. It takes the inset ring the live room's and practice room's
  full-width scrollers use (`focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo`): the
  same indigo 2 px, drawn inside the edge, in the slides' 16 px side padding and the row's 2 px below, over no content.
- **D3, focus by a tap.** A tap or click on the hero now focuses the region (it has `tabIndex={0}`). That focus already
  isn't counted as keyboard focus (TAP_FOCUS_MS, F78 review L2), so a tap pauses only while the finger is down, as
  today; `:focus-visible` doesn't match a pointer focus, so no ring.
- **D4, what goes.** The dot buttons, `aria-current` on them, `goTo` (only they used it). The copy stays: `hero.of`
  labels each slide too. No new strings.
- **D6, one slide: no tab stop.** With one slide the arrows have nothing to do, so the region is focusable only when
  there are two or more (`tabIndex` 0, else none); the one slide's links stay reachable as before.
- **D5, e2e's way to a slide.** `show()` rests the mouse on the hero's dot row (a hover pause, as the dot tap left it
  before), focuses the region, presses ArrowRight or ArrowLeft from the slide shown to the one asked (never across the
  loop's copy), then blurs it, so no focus ring is in the screen. The screens stay the same apart from the dots.
- **Scope with the lead skipped**: the PM wrote this spec today with its size (S), its panel and its owns, and nothing
  in the backlog belongs to it; lane mode skips the close-out too (usage kept lean, the owner, 4 Dec).

## Design
No API, query, live, money or i18n change. `hero.tsx`: the dot row becomes `<div data-hero-dots aria-hidden="true">`
with one `<span>` per slide (`carousel.dotStyle(index)`: 6 px tall, 18 px wide shown else 6, indigo shown else
line-strong, width and colour transitions on the move's 0.96 s and easing, none while still or with reduced motion —
unchanged), inline style `DOTS` (flex, centred, gap 6, padding 4 / 2). The region gets `tabIndex={0}` and the inset
focus ring. `use-carousel.ts`: `goTo` removed; comments about dots as controls updated. `placeholder.tsx`: the held
height becomes 338 + 12 + 12 (the row's 4 + 6 + 2) so the button below moves at most once.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| Final · Guest home (poster hero slides) | `/` guest | poster (dot 1) | mock db; `show(0)` | `home-hero-poster-{en,am}` |
| same | `/` guest | live (dot 2) | `show(1)` | `home-hero-live-{en,am}` |
| same | `/` guest | winner (dot 3) | `show(2)` | `home-hero-winner-{en,am}` |
| same | `/` guest | kit (dot 4 of 4) | `addKits(1)`, `show(3)` | `home-hero-kit-{en,am}` |
| same | `/` guest | nothing live (kit, dot 3 of 3) | live drops deleted, a kit added, `show(2)` | `home-hero-nolive-{en,am}` |
| same | `/` guest | one slide (no dots) | live drops and results deleted | `home-hero-one-{en,am}` |

## Files
- `apps/miniapp/src/features/home/hero/hero.tsx`: the dot row as an `aria-hidden` indicator; the region focusable.
- `apps/miniapp/src/features/home/hero/use-carousel.ts`: `goTo` out; comments.
- `apps/miniapp/src/features/home/hero/placeholder.tsx`: the held height with the new row.
- `apps/miniapp/src/features/home/hero/hero.test.tsx`: `dots()` reads the indicator; the new unit tests; the dot-tap tests
  rewritten for the arrows.
- `e2e/home-hero.spec.ts`: `show()` by the arrows; the row's measures; no dot buttons.
- `docs/tasks/F86/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `hero.test.tsx` "the dots only show: one aria-hidden row of dots, no buttons, nothing in it focusable (F86)" | the row `aria-hidden`, four dots, no button anywhere in the hero, nothing focusable in the row (review Q7: the claim narrowed to what it checks) |
| 1 | `hero.test.tsx` "the dots in step: the next dot grows to 18 px with the move…" | 6 → 18 px with the move's time and easing, on the indicator |
| 1 | `hero.test.tsx` "the region takes keyboard focus, with the focus ring; focus pauses it; the arrows on it move it (F86)" | `tabIndex` 0, `document.activeElement` is the region, paused while focused, arrows sent to the focused element switch slides, 3 s restart after blur |
| 1 | `hero.test.tsx` "a tap's focus on the region … isn't keyboard focus" | a tap focuses the region without pausing it past the 3 s |
| 1 | `hero.test.tsx` "one slide: no autoplay and no dots" | no dot row and no tab stop (D6) |
| 2 | `e2e/home-hero.spec.ts` `home-hero-{poster,live,winner,kit,nolive,one}-{en,am}` | checkScreen green (no small target in the hero) |
| 2 | `e2e/home-hero.spec.ts` "F86 AC2: the dot row as the board" (en, am; slides 1 and 4 of 4) | 6 × 6 dots, the shown 18, 6 px apart, 10 px below the slide, 14 px to Sign up free, `aria-hidden`, no buttons |
| 2 | `e2e/home-hero.spec.ts` "AC3: Sign up free never moves" (+ with a kit) | the same y on every slide, both languages |
| 3 | `pnpm verify` | the gate |

## Risks
- Accessibility: the keyboard's only way in is now the region (the poster slide has no link). Covered by the focus test
  and the e2e reaching every slide by the arrows. Screen readers keep the region's label and "n of total" per slide.
- Layout: margin collapse would turn 14 into 12 — padding avoids it; e2e measures the real boxes.
- Bundle: smaller (no buttons, no `goTo`).
- Money, live/clock, privacy: none touched.

## Out of scope
The slides, autoplay timing, swipe, the pause rules, the signed-in Home, the desktop Home, Home's gap above Sign up free.

## Sub-tasks
None (size S).
