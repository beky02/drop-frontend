# F110 — Report

## Review brief
- **What:** the four practice pages (`/practice`, `/practice/quiz`, `/practice/live`, `/practice/done`) restyled to the
  owner's final phone row 13 (FinPractice, FinPracticeQuiz, FinPracticeLive, FinPracticeDone) and given the Desktop row 7
  layout from 1024 px (DeskPractice ×4). Practice stays client-only: `packages/practice` is unchanged (rule 6).
- **Phone:** `tour-screen.tsx` (the lessons, the bare Done page), `lesson-parts.tsx` (step bar, faces, outcomes, clock
  note, the choices' look), `done-parts.tsx` (Done: chips, "In a real drop", Practice again), `practice-room.tsx` (the
  room's header, band, Leading now, Last bids, the bottom card with the clock, phase line and free bid), with
  `lesson-data.ts`, `round-parts.tsx`, `use-pick.ts`, `practice-icons.tsx`.
- **Flow (D3, after review):** Skip goes to the free round; at the round's end the room draws Done in place with the
  round's figures (no page change, so it works offline); Practice again starts a new round there. `/practice/done`
  opened on its own shows the title alone.
- **Clock lines (D1/D2):** the note and "In a real drop"'s clock fact read `/config`'s `defaultDrop.phases`
  (`clock-steps.ts`, core-ts `formatCountdown`), with no-number lines without an answer; the samples' reset is the
  round's own (core-ts `resetSeconds` at Final: 0:30), never the board's 0:10 sample.
- **Desktop (D12):** a lazy chunk (`desktop/desktop-practice.tsx`) behind one switch (`PracticeLayout`: `LazyBoundary`,
  the phone page as fallback, a CSS-shown first-paint skeleton). The step state lives above the switch.
- **Rule 9 (D7):** the own row shows `Me.phoneMaskedOwn` only when signed in; a guest sees "You" alone.
- **Outside owns:** `routes.ts` (frames), `desktop-pages.test.ts`, `app-shell.test.tsx`, `e2e/desktop-off-phone.spec.ts`,
  `howItWorks/{en,am}.json` (`costMax` removed), `docs/v2/routes.md`. **Decisions:** auto-approved plan D1–D12 (lane
  mode). **Not done:** the starter card (parked, spec 4).

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task), re-run after the review fixes (main 4107c92c merged, with
F111; main has moved since only by the board commit 10c646e7, README only).
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors) | `pnpm check-changed` |
| Vitest | PASS 724/724 in 35 files: practice 39 (5 files), the whole `src/shell` (the PM's ask: `app-shell.test`'s phone-column list has `/story/` in place of `/practice/`), `src/lib` | `pnpm vitest run src/shell src/lib src/features/practice` (in apps/miniapp) |
| mock build | PASS | `pnpm build:mock` |
| e2e | PASS 106/106: practice 20, desktop-practice 25, desktop-off-phone 27, back 34; desktop-practice's done-won and live-outbid also 24/24 with `--repeat-each=2` | `pnpm exec playwright test e2e/practice.spec.ts e2e/desktop-practice.spec.ts e2e/desktop-off-phone.spec.ts e2e/back.spec.ts --project=static --workers=2` |
| live build | PASS | `pnpm build -- --concurrency=2` |
| size-limit | PASS, all 34 routes < 300 kB | `pnpm size` |

Size-limit (kB gzipped, live build; F111's report in brackets, F109's for the practice routes):
- the practice routes: **`/practice/live` 295.04 (286.93)**, `/practice` 280.20, `/practice/quiz` 280.13,
  `/practice/done` 279.78 (all ≤ 282.84 before).
- the largest: `/` 297.98 (298.13) · `/drop/live` 296.52 (295.83) · `/drops` 296.24 (296.42) · `/drop` 295.52 (295.72) ·
  `/me` 294.46 (294.60) · `/drop/wait` 294.19 (294.39) · `/drop/result` 291.54 · `/drop/joined` 290.39 · the rest ≤ 288.40.
- `/practice/live` +8.1: the restyled room (`round-parts.tsx`, the icons), Done now drawn in the room (`done-parts.tsx`,
  +1.4 since the first gate: the price of Done working offline), the first-paint skeleton's shapes for all four steps,
  and the lazy loader; the desktop body and its CSS are the lazy chunk. The lesson routes fell ~1.2 (they no longer
  load How it works' messages). Nothing of F110 reaches `/` beyond `desktop-pages.ts`' four entries and `routes.ts`'
  strings. perf-budget isn't on the panel: size-limit replaces it (the owner, 26 Nov 2026).

## Review findings
Panel: spec-verifier (PASS), design-match (PASS), live-clock-reviewer (FAIL: L1), quality-reviewer (FAIL: Q1).
**The fixes below were not re-reviewed** (no re-review for fixes); each new test was proven red, then green.
| ID | Severity | Finding | Outcome |
|---|---|---|---|
| L1 | MAJOR | After the round ended the room stayed up (until Done's page loaded) with a live "Bid · practice (free)" at 0:00 | Fixed: `playerOf` turns the button off once ended; and Done is drawn in place at the end (D3), so there's no wait. round-result.test "the button once the clock has run out" |
| Q1 | MAJOR | The round's end needed the network: Done was a page change whose code isn't on the round's page (the e2e had to come back online) | Fixed: Done drawn in place (`PracticeLayout` view "done"); the e2e now plays offline to Done; the URL stays `/practice/live/` |
| L2 | MINOR | The lessons' sample reset used its own phase lookup, not core-ts | Fixed: `resetSeconds(startOf(phases) * 1000, phases)` |
| L3 / Q5 | MINOR | `resultOf` had no exact test (seconds only within 30–33; lost checked only `r=lost`) | Fixed: round-result.test with exact times ({won, 1, 31}, {lost, 1, 50}, null for intro and running) |
| L4 | NIT | The lesson pages and the room fell back to bundled terms under different conditions | Fixed: one guard, `roundTerms(drop)` |
| Q2 | MINOR | Done's Suspense fallback was a bare Done, flashing before the URL's figures | Moot: Done reads no URL now (no Suspense, no `useSearchParams` on the practice pages) |
| Q3 | MINOR | The unlayered `.again` box-shadow beat `focus-ring`'s halo | Fixed: the inset line is a utility beside `focus-ring` |
| Q4 | MINOR | The desktop chunk imported runtime code from the phone page module | Fixed: `lesson-parts.tsx` and `done-parts.tsx`, imported by both layouts |
| Q6 | MINOR | `export interface Pick` hid TypeScript's `Pick<T, K>` | Fixed: renamed `QuizPick` |
| Q7 | MINOR | `FACE_COLOUR` keyed by string; a misspelt name fell back silently | Fixed: `ScriptedName` union, `satisfies Record<ScriptedName, …>`, no fallback |
| Q8 | MINOR | Practice again pushed a second round, then a second Done into history | Fixed: in the room it restarts in place (no history entry); the bare Done page's link `replace`s |
| D1 / S2 | MINOR | The phase line reads "Final · …", the board "Final phase · …" | Kept, recorded as a deviation (plan D2): the real room's shared line, as F106 kept over DkLive. For the PM below |
| D2 | MINOR | The boards' green S and Y are mint with a dark letter | Kept: the palette has no green; noted in plan D9 (contrast pairs) |
| D3 | MINOR | Desktop stage header padding ~10 px, the board's 18 × 24 | Fixed: `.roomHead` 18px 24px |
| D4 | MINOR | Done's aside 400 px (board 448), Leading card 520 px (board 556): content-box widths applied as border-box | Fixed: 448 and 556 (and in the skeleton) |
| D5 | MINOR | The header's bot count changed at Start (intro round 3 bots, then 5–6) | Fixed: "You + N practice bots" shows from Start (phone and desktop); desktop-practice.test asserts it |
| D6 | NIT | Three am outcome lines differ from the board's am | Added to the native review list below |
| D7 | NIT | The guest's own avatar blue, the board's mint | Fixed: mint |
| D8 | NIT | Desktop offsets of ~6–8 px; the footer pinned (shell) | Not changed: shell behaviour; for the PM below |
| S1 | MINOR | plan.md's AC→tests table named tests that don't exist | Fixed: real names |
| S3 | MINOR | plan.md and routes.md edits were uncommitted | Fixed: committed (routes.md listed outside owns) |
| S4 | MINOR | No desktop test checked the practice labels | Fixed: desktop-practice.test checks the band, PRACTICE and "practice bot" |
| S5 | NIT | README's F110 row lagged the spec | The PM's (lane mode) |

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Boards matched at 360 and at 1440/1280/1024, en + am, `checkScreen()` | PASS (deviations below) | `e2e/practice.spec.ts` (9 practice states × en/am at 360, plus the story); `e2e/desktop-practice.spec.ts` desk-practice-{watch,quiz-right,live-outbid,done-won}-{1440,1280,1024}-{en,am} + the 1440 column check; desktop-practice.test (12) |
| 1 (flow, D3) | PASS | practice-room.test "a guest: … Done shows in place (seed 2); Practice again starts over", "outbid by a bot (seed 3) … Done lost in place"; desktop-practice.test "signed in: … at the end Done in place, then Practice again"; tour-screen.test "step 1: … Skip goes to the free round", "/practice/done opened bare: the title alone …"; round-result.test |
| 1 (clock, D1/D2) | PASS | clock-steps.test (3); tour-screen.test "the note and the samples read /config's phases", "the mock's /config", "no answer from /config", "in Amharic: the resets joined by the board's ፣"; practice-room.test "the clock: Final's 0:30 …" |
| 1 (spec 4, starter parked) | PASS | tour-screen.test "a win: … no starter card"; desktop-practice.test "opened bare: … no starter card" |
| 1 (spec 5, rule 9) | PASS | practice-room.test "signed in: … your own mask, never a full number", "a guest: … You, no line"; desktop-practice.test "signed in: … your own row and mask"; e2e desk-practice-live-outbid checks the own mask |
| 2 `packages/practice` imports only core-ts, ui, i18n | PASS | `packages/practice` unchanged; `pnpm check-changed` (boundaries lint) 0 errors |
| 3 No real drop, no money | PASS | practice-room.test "opens no socket and sends no request, start to end" (now through Done), "A5Intro: … no money anywhere"; e2e plays the round offline to Done |
| 4 Every route under 300 kB | PASS | `pnpm size`: max `/` 297.98, `/practice/live` 295.04 |
| 5 Gate | PASS | the table above |

## Tests proven
Each was green, then the behaviour it guards was broken once, the test went red, and the code was restored.
- practice-room.test "signed in: your own row … your own mask" — the own row's line returned null.
- practice-room.test "a guest: … (You, no line)" — the guest's row built with `withYou: true` ("(you)" and a line).
- tour-screen.test "no answer from /config: the note without numbers" — the steps taken from the bundled phases.
- tour-screen.test "the note and the samples read /config's phases" — the samples' reset fixed at "0:30".
- tour-screen.test "a bot's win: … under a minute in seconds" — the seconds never used (always minutes).
- desktop-practice.test "step 2: … a wrong pick explains and shakes them" — the desktop group rendered without the ref
  (the shake animated nothing).
- After review:
  - round-result.test "the button once the clock has run out" — `playerOf`'s ended branch removed.
  - round-result.test "a bot's win: your one bid, and the round to the last bot's deadline" — seconds counted to the
    tick that saw the end, not the engine's deadline.
  - practice-room.test "a guest: … Done shows in place" — Done never drawn (the room stays at the end).
  - practice-room.test "a guest: … Practice again starts over" — Practice again without `onAgain` (a link only).
  - practice-room.test "outbid by a bot … Done lost in place" — Done's heading not focused at the end.
  - desktop-practice.test "signed in: the stage card labelled practice …" — the band removed from the desktop stage;
    then the bot count shown in the intro.
- Superseded by the in-place Done: the first build's "Done replaces the page once" (it found a real bug, a replace on
  every tick, before the URL flow was dropped) and "opened bare, or with figures it can't trust" (`parseResult`).

## Screens
All at 360 × 800 (phone) or full page at 1440/1280/1024 (desktop), en and am, each ending in `checkScreen()`.
| Board | State | am | en | Matches? |
|---|---|---|---|---|
| FinPractice | watch | practice-watch-am | practice-watch-en | yes (D2: the reset reads 0:30, the note 5:00 … 0:10 from `/config`) |
| FinPracticeQuiz | quiz-right, quiz-wrong | practice-quiz-{right,wrong}-am | -en | yes (faces in the boards' colours, green as mint: D9) |
| (A5Intro, F35) | live-intro | practice-live-intro-am | -en | D6 (the intro sheet stays) |
| FinPracticeLive | live-leading, live-outbid | practice-live-{leading,outbid}-am | -en | yes; the name wraps at 360 rather than the board's ellipsis (no cut-off text); "Final · … 0:30" (D2) |
| FinPracticeDone | done-won, done-lost (in place after a round), done (bare page) | practice-done{,-won,-lost}-am | -en | yes; See real drops in place of the starter card (D5); lost = D4 |
| DeskPractice ×4 | watch, quiz-right, live-outbid (signed in), done-won (after a round) | desk-practice-{state}-{1440,1280,1024}-am | -en | yes (same deviations) |

## Self-review
- Server is right: nothing real is shown or charged; practice reads only `/config` and `/me` (signed in), already held.
- Money: the only amount is Done's `formatEtb(0)`; no `/ 100`, `toFixed`, `parseFloat`; fees, ladders and max spend not shown.
- Clock: the round runs on the engine and the one `useNow(250)` ticker (F35); clock lines through core-ts
  (`formatCountdown`, `resetSeconds`); `Date.now()` only at Start and a tap, in the app hook (F35's), never in core-ts.
- Idempotency: none (nothing chargeable).
- New values: the result's `bids` = ladder length − bids left, `seconds` from Start to the engine's deadline (exact
  test); Done's chips read only that result; the clock note reads `/config`'s phases, the samples the round's own terms.
- Async tests: the room tests advance the fake clock past the end and assert Done's heading; the lesson tests wait for
  `/config`'s answer.
- Static export: no URL reads on the practice pages any more; `check-static-export` passes in the build.
- Boundaries and privacy: `packages/practice` unchanged; the own row uses `Me.phoneMaskedOwn` only when signed in.
- Copy: every string through `packages/i18n` (practice namespace) in en and am; the new lines drafted for the native review.
- Screens: every state has am and en screenshots (above).
- Docs: plan.md's Files list and AC→tests match the code (after the review fixes).

## Gaps
- None open. (The first build's "Done needs the network" gap is fixed: Done is drawn in place.)

## For the PM
- **Native Amharic review** of the lines drafted from the boards' words (no board source): `clockNoteAny`, `real4Any`
  (the no-number fallbacks), the chips' plurals, `dSeconds`; and three outcome lines kept from F35 that differ from the
  board's am (design-match D6): "Abebe እና Sara ተበልጠዋል።" (board "…በልጠዋል።"), "የመጨረሻው ቢድ የDawit ነበር።" (board
  "የDawit ቢድ የመጨረሻው ነበር።"), "ሰዓቱ 0:00 ደረሰ፤ ስለዚህ Dawit አሸነፈ!" (board without "ስለዚህ").
- **Deviations to accept:** D2 (Final's 0:30, not the board's 0:10 sample; and "Final · …" as the real room's line, not
  the board's "Final phase · …": both rooms share it, so a change is one word in `common` for both), D1 (the clock note
  from `/config`: 5:00 … 0:10), D3 (Done in place: `/practice/live` stays the URL after the round), D5 (See real drops
  in place of the starter card), D6 (the intro sheet stays), D9 (the boards' green as the palette's mint), the phone
  room's name wrapping at 360.
- **Shell (design-match D8):** on desktop the footer sits at the window's bottom, not 72 px under short content; a shell
  matter for every short desktop page, not F110's.

## Follow-ups
- BidBar's `practice` prop is unused now that practice draws its own bid card (F106's kit; a one-line clean-up).
- `/practice/live` +8.1 kB: the first-paint skeleton carries all four steps' shapes on every practice route; one per
  route would save about a kilobyte.
- `/practice/done` is now only reachable by hand (nothing links to it): a candidate to remove with its route once the
  owner confirms (routes.ts, size-limit, desktop-pages, e2e).
