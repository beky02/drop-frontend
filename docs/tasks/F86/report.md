# F86 report — the hero's dots as the design draws them

## What changed
- The guest hero's dots are an `aria-hidden` indicator as the board draws them: 6 × 6 px, the shown one 18 px, 6 px apart,
  10 px under the slide, Sign up free 14 px under the row (no buttons; `goTo` removed).
- The hero region is the keyboard's way in: focusable when there are two or more slides, the inset indigo ring, the arrows
  move it, focus pauses it; an arrow from a slide's link keeps focus on the region; a right or middle press isn't keyboard
  focus.
- Tests: the indicator, the dots in step, the focused region, tap and right-click focus, one slide with no tab stop; e2e
  reaches every slide by the arrows and measures the row against the board in en and am.

## Deviations from the design
- The board's slides start at the carousel's top; ours keep F85's 6 px viewport padding (glyph room), so the dot row's own
  top padding is 4 px to measure the board's 10 px from the slide.
- The board draws no focus state; the region takes the inset ring the live room's full-width scroller uses (plan D2).

## Contract requests
None.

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
| `pnpm check`, after the review fixes | PASS: 30/30 tasks, miniapp 2427/2427, root 431/431, i18n, contract types, format, static export | `pnpm check` |
| hero e2e, after the review fixes | PASS 18/18 (en, am) | `pnpm build:mock`, `playwright test --project=static e2e/home-hero.spec.ts --retries=0` |
| `pnpm check`, first run | PASS but one flake outside F86: `notifications/me-refetch.test.tsx` "reads it again on a return to the app once its copy is 10 s old…" (expected 1 read, got 2) under the full run's load; alone 3/3 green. 2424/2425 then; the chain's later steps run by hand: root tests 431/431, i18n OK, contract types OK, format OK (after prettier on two files), static export OK | `pnpm check`, then the steps after turbo |
| `pnpm build` | PASS (live build, no MSW in out/) | `pnpm build` |
| `pnpm size` | PASS: `/` 288.52 (main 288.51), `/drop` 289.57 (289.57), `/drop/live` 288.61, `/me` 287.02, `/drop/wait` 287.28; all under 290 | `pnpm size` |
| hero e2e | PASS 18/18 (en, am) | `pnpm screens --grep hero --retries=0` |
| final `pnpm verify` (`f5a0d8d5`, main merged, under `final-verify.lock`, AC power) | PASS in 11 min, 1 flaky outside F86 (below). Check 30/30 tasks; build; size: `/` 288.48, `/drop` 289.57, `/drop/live` 288.61, `/drop/wait` 287.25 (all under 290); live 106/106; static 1079 passed + 1 flaky (9.9 min); dev 2/2 | `pnpm verify` |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | met | `hero.test.tsx`: "the dots only show…", "the dots in step…", "the region takes keyboard focus, with the focus ring; focus pauses it; the arrows on it move it (F86)", "a tap's focus on the region…", "one slide: no autoplay and no dots"; red first (5 failed before the change), then green |
| 2 | met | `home-hero-{poster,live,winner,kit,nolive,one}-{en,am}` with `checkScreen()` green; "F86 AC2: the dot row as the board" (en, am) on slides 1 and 4 of 4: dots 6 tall, widths 18/6/6/6, gaps 6, 10 px under the slide, 14 px to Sign up free; "AC3: Sign up free never moves" (+ with a kit) green |
| 3 | met | the final `pnpm verify` green (`f5a0d8d5`), no smoke (no API, live, session or contract change) |

## Tests proven
- "the dots only show…": the row's `aria-hidden` removed → red.
- "the region takes keyboard focus…": `tabIndex` removed → red (with "a tap's focus…" and "reduced motion…"); the focus
  pause flipped to `setFocus(false)` → red; the ring's class removed → red.
- "a tap's focus on the region…": the TAP_FOCUS_MS check removed (every focus counted as keyboard focus) → red.
- "the dots in step…": the shown dot's width fixed at 6 → red (with "reduced motion…").
- "one slide: no autoplay and no dots": the tab-stop assertion written first → red against `tabIndex={0}`, green with D6.
- "F86 AC2: the dot row as the board": the row's `paddingBottom` set to 0, rebuilt → red in en and am ("Sign up free under
  the dots", expected 14, received 12).
- After the review: "a right-click's focus on the region…" (Q2) red before the fix, green after; "an arrow on a slide's link…"
  (Q3) red before the fix, green after; "F86 AC2: the dot row as the board" (Q1, hardened) red again against paddingBottom 0.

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
One pass: spec-verifier PASS, quality-reviewer PASS, design-match PASS (no findings). No BLOCKER or MAJOR.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec-verifier | MINOR | README's F86 row still says in_progress | rejected: lane mode, the PM owns `docs/tasks/README.md`; status lives in the spec |
| Q1 | quality-reviewer | MINOR | `expectBoardDots` compares exact fractional boxes (Pixel 5, 2.75 dppx) and measures without waiting for the dots' own transition | fixed in the review-fix commit: whole px (`Math.round`) and a poll until the row has no running animation; still red against the 2 px bug (paddingBottom 0: expected 14, received 12, en and am), green restored |
| Q2 | quality-reviewer | MINOR | a right or middle press focuses the now-focusable region and counted as keyboard focus (paused until blur) | fixed: `lastPointer` stamped before the button check; test "a right-click's focus on the region isn't keyboard focus…" red first (position 0, expected 1), then green |
| Q3 | quality-reviewer | MINOR | an arrow on a slide's link moves the slide, the link's slide turns inert and focus falls to the page | fixed: `onKeyDown` focuses the region first when the key came from inside; test "an arrow on a slide's link moves the slide and leaves focus on the region" red first (focus stayed on the link), then green |
| Q4 | quality-reviewer | MINOR | the placeholder's 338 + 12 + 12 is hand-synced with the hero's styles; nothing tests they agree | follow-up (an e2e that measures the held placeholder against the hero; the am slides are taller than 338, so it needs care) |
| Q5 | quality-reviewer | MINOR | the row's 2 px only make 14 with `guest-home.tsx`'s `mt-s-5`; that file doesn't say so | follow-up: `guest-home.tsx` is outside F86's owns (a one-line comment at its `mt-s-5`, or Home owns the 14); e2e AC2 guards it meanwhile |
| Q6 | quality-reviewer | MINOR | TAP_FOCUS_MS's comment still says "a tapped button" | fixed (comment) |
| Q7 | quality-reviewer | MINOR | the plan's AC row claimed more than the "dots only show" test checks | fixed: the plan's row narrowed |

Notes: design-match found the shown dot `--c-indigo` = the board's `#1B1A3A`, the rest `--c-line-strong` = `#C9CBDA`; everything below
the dots moved up 36 px as expected; the one-slide screen is identical to F85's. The focused-region ring (D2) has no screenshot
(the board draws no focus state). quality-reviewer asked whether a tap on the full-width focusable hero flashes Chromium's tap
highlight in the WebView (no `-webkit-tap-highlight-color` rule in the app): a follow-up to look at on a device.

## Gaps
- Flaky in the final verify, outside F86: `e2e/live-room.spec.ts` "live-joined-toast-am" failed once and passed on retry.
  First error at `live-room.ts:283`: expected no navigation, received `/drop/?code=DR-0M5R0&sheet=join` (under the full run's
  load; the live room isn't touched here).
- The `me-refetch` flake under the first full check's load (outside F86); the check after the review fixes was green 30/30.
- Review fixes Q1, Q2, Q3 (and the Q6/Q7 wording) were not re-reviewed: each is proven red then green.
- The tap highlight on a real Android WebView, now that the whole hero is focusable, isn't checked (no device).

## Follow-ups
- Q4: an e2e that checks the hero's placeholder height against the hero at 360 px (en), so "moves at most once" doesn't rest
  on two hand-synced files.
- Q5: a one-line comment at `guest-home.tsx`'s `mt-s-5` naming the hero's 2 px (or Home owns the 14 px), by whoever owns that file.
- Look at a tap on the hero in the telebirr WebView for a tap-highlight flash; add `-webkit-tap-highlight-color: transparent`
  on the region if it shows.
