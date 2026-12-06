# F86 report — the hero's dots as the design draws them

## Review brief
- **What changed.** The guest hero's dots (`apps/miniapp/src/features/home/hero/hero.tsx`) are no longer 48 × 48 buttons:
  one `aria-hidden` row (`data-hero-dots`) of spans, 6 × 6 px, the shown one 18 px wide, 6 px apart, padded 4 px above
  (10 px from the slide with the viewport's 6) and 2 px below (14 px to Sign up free with Home's 12). `dotStyle` (colours,
  in-step width and colour transition, none at rest or with reduced motion) is unchanged.
- **Keyboard.** The region takes focus itself (`tabIndex` 0 when there are two or more slides) with the inset indigo ring
  the live room's full-width scroller uses; the existing arrow handler and focus pause now work on it. `goTo` removed from
  `use-carousel.ts` (only the dot buttons used it). `placeholder.tsx` holds the new height (338 + 12 + 12).
- **Tests.** `hero.test.tsx`: the indicator (aria-hidden, no buttons), the dots in step, focus on the region (ring,
  pause, arrows, 3 s restart), a tap's focus not pausing, one slide with no tab stop; the dot-tap test removed.
  `e2e/home-hero.spec.ts`: `show()` hovers the dot row, focuses the hero, presses the arrows from the slide shown, blurs;
  a new "F86 AC2: the dot row as the board" measures the boxes.
- **Risk.** Accessibility (the region is now the keyboard's only way in for the poster slide); layout (a margin would
  collapse 14 → 12, hence padding). No API, live, money, i18n or contract change.
- **Decisions.** The owner's "Dots only show" (6 Dec 2026). Mine (plan D1–D6): padding split 4/2 to leave
  `guest-home.tsx` untouched; the inset ring for a full-bleed region; no tab stop for one slide.
- **Not done.** Home's own gap above Sign up free, the slides, timing, swipe, the signed-in and desktop Homes.

## Automated gate
| check | result | command |
|---|---|---|
| unit, hero | PASS 50/50 (hero + pick-slides) | `pnpm vitest run src/features/home/hero/` |
| `pnpm check` | PASS but one flake outside F86: `notifications/me-refetch.test.tsx` "reads it again on a return to the app once its copy is 10 s old…" (expected 1 read, got 2) under the full run's load; alone 3/3 green. 2424/2425 then; the chain's later steps run by hand: root tests 431/431, i18n OK, contract types OK, format OK (after prettier on two files), static export OK | `pnpm check`, then the steps after turbo |
| `pnpm build` | PASS (live build, no MSW in out/) | `pnpm build` |
| `pnpm size` | PASS: `/` 288.52 (main 288.51), `/drop` 289.57 (289.57), `/drop/live` 288.61, `/me` 287.02, `/drop/wait` 287.28; all under 290 | `pnpm size` |
| hero e2e | PASS 18/18 (en, am) | `pnpm screens --grep hero --retries=0` |
| final `pnpm verify` | pending | |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | met | `hero.test.tsx`: "the dots only show…", "the dots in step…", "the region takes keyboard focus, with the focus ring; focus pauses it; the arrows on it move it (F86)", "a tap's focus on the region…", "one slide: no autoplay and no dots"; red first (5 failed before the change), then green |
| 2 | met | `home-hero-{poster,live,winner,kit,nolive,one}-{en,am}` with `checkScreen()` green; "F86 AC2: the dot row as the board" (en, am) on slides 1 and 4 of 4: dots 6 tall, widths 18/6/6/6, gaps 6, 10 px under the slide, 14 px to Sign up free; "AC3: Sign up free never moves" (+ with a kit) green |
| 3 | pending | the final `pnpm verify` |

## Tests proven
- "the dots only show…": the row's `aria-hidden` removed → red.
- "the region takes keyboard focus…": `tabIndex` removed → red (with "a tap's focus…" and "reduced motion…"); the focus
  pause flipped to `setFocus(false)` → red; the ring's class removed → red.
- "a tap's focus on the region…": the TAP_FOCUS_MS check removed (every focus counted as keyboard focus) → red.
- "the dots in step…": the shown dot's width fixed at 6 → red (with "reduced motion…").
- "one slide: no autoplay and no dots": the tab-stop assertion written first → red against `tabIndex={0}`, green with D6.
- "F86 AC2: the dot row as the board": the row's `paddingBottom` set to 0, rebuilt → red in en and am ("Sign up free under
  the dots", expected 14, received 12).

## Screens
| frame | state | am | en | matches the frame? |
|---|---|---|---|---|
| Final · Guest home (poster hero slides) | poster | `home-hero-poster-am.png` | `home-hero-poster-en.png` | yes: dots 6 px apart under the slide |
| same | live | `home-hero-live-am.png` | `home-hero-live-en.png` | yes |
| same | winner | `home-hero-winner-am.png` | `home-hero-winner-en.png` | yes |
| same | kit (4 of 4) | `home-hero-kit-am.png` | `home-hero-kit-en.png` | yes |
| same | nothing live | `home-hero-nolive-am.png` | `home-hero-nolive-en.png` | yes |
| same | one slide (no dots) | `home-hero-one-am.png` | `home-hero-one-en.png` | yes |

## Self-review
- Server is right, money, clock, idempotency: not touched (no API, money or live code in the diff).
- New values: the dot row reads `carousel.dotStyle(index)` per slide, `shown` as before; nothing else rewired.
- Async tests: unit tests on fake timers assert after `act`; e2e waits for the slide's `aria-hidden` and the rest state.
- Static export: no change to routes, config or server features (`check-static-export` OK).
- Boundaries and privacy: no imports added; no phone numbers.
- Copy: no strings added or removed (`hero.of` still labels each slide).
- Screens: all 12 retaken and looked at (winner en, live am opened).
- Docs: plan's Files and AC → tests names match the code (D6 added after the single-slide test).

## Review findings
(pending)

## Gaps
- The `me-refetch` flake under the full check's load (outside F86).
