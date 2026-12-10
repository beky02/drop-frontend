# F110 — Report

## Review brief
- **What:** the four practice pages (`/practice`, `/practice/quiz`, `/practice/live`, `/practice/done`) restyled to the
  owner's final phone row 13 (FinPractice, FinPracticeQuiz, FinPracticeLive, FinPracticeDone) and given the Desktop row 7
  layout from 1024 px (DeskPractice ×4). Practice stays client-only: `packages/practice` is unchanged (rule 6).
- **Phone:** `tour-screen.tsx` (the step bar, the lessons' round card, outcomes, clock note, quiz; Done with its chips and
  "In a real drop"), `practice-room.tsx` (the room's header, band, Leading now, Last bids, the bottom card with the clock,
  phase line and free bid), with shared pieces in `lesson-data.ts`, `round-parts.tsx`, `use-pick.ts`, `practice-icons.tsx`.
- **Flow (D3):** Skip goes to the free round; the round's end `router.replace`s once to
  `/practice/done/?r=won|lost&bids=N&s=S` (`practice-result.ts`); Done opened bare shows the title alone.
- **Clock lines (D1/D2):** the note and "In a real drop"'s clock fact read `/config`'s `defaultDrop.phases`
  (`clock-steps.ts`, core-ts `formatCountdown`), with no-number lines without an answer; the samples' reset is the
  round's own (Final's 0:30), never the board's 0:10 sample.
- **Desktop (D12):** a lazy chunk (`desktop/desktop-practice.tsx`) inside `LazyBoundary`, the phone page as its fallback,
  a CSS-shown first-paint skeleton (`desktop/practice-skeleton.tsx`). The step state lives above the layout switch.
- **Rule 9 (D7):** the own row shows `Me.phoneMaskedOwn` only when signed in; a guest sees "You" alone.
- **Outside owns:** `routes.ts` (frames), `desktop-pages.test.ts`, `app-shell.test.tsx`, `e2e/desktop-off-phone.spec.ts`,
  `howItWorks/{en,am}.json` (`costMax` removed). **Decisions:** auto-approved plan D1–D12 (lane mode). **Not done:** the
  starter card (parked, spec 4).

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task), on `b66b3fee` (main merged, with F111).
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (10/10 tasks) | `pnpm check-changed` |
| the touched Vitest files | PASS 109/109 (practice 37, shell desktop-pages + app-shell, routes) | `pnpm vitest run src/features/practice src/shell/desktop-pages.test.ts src/shell/app-shell.test.tsx src/routes.test.ts` (in apps/miniapp) |
| i18n key check, format, static export (source) | PASS (48 namespaces; Prettier clean; no server-only features) | `node scripts/check-i18n.mjs`, `pnpm format:check`, `node scripts/check-static-export.mjs --source` |
| mock build | PASS | `pnpm build:mock` |
| e2e | PASS 106/106: practice 20, desktop-practice 25, desktop-off-phone 27, back 34 (also desktop-wait, green before the merge) | `pnpm exec playwright test e2e/practice.spec.ts e2e/desktop-practice.spec.ts e2e/desktop-off-phone.spec.ts e2e/back.spec.ts --project=static --workers=2` |
| live build | PASS | `pnpm build -- --concurrency=2` |
| size-limit | PASS, all 34 routes < 300 kB | `pnpm size` |

Size-limit (kB gzipped, live build; F111's report in brackets, F109's for the practice routes):
- the practice routes: **`/practice/live` 293.65 (286.93)**, `/practice` 281.47, `/practice/quiz` 281.40,
  `/practice/done` 281.05 (all ≤ 282.84 before).
- the largest: `/` 297.98 (298.13) · `/drop/live` 296.52 (295.83) · `/drops` 296.23 (296.42) · `/drop` 295.52 (295.72) ·
  `/me` 294.46 (294.60) · `/drop/wait` 294.18 (294.39) · `/drop/result` 291.54 · `/drop/joined` 290.39 · the rest ≤ 288.40.
- `/practice/live` +6.7: its page chunk (13.3 kB gz) holds the restyled room (`round-parts.tsx`, the icons), the
  first-paint skeleton's shapes and class maps for all four steps, and the lazy loader; the desktop body and its CSS are
  the lazy chunk. Nothing of F110 reaches `/` beyond `desktop-pages.ts`' four entries and `routes.ts`' strings.
  perf-budget isn't on the panel: size-limit replaces it (the owner, 26 Nov 2026).

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Boards matched at 360 and at 1440/1280/1024, en + am, `checkScreen()` | PASS (deviations below) | `e2e/practice.spec.ts` (9 practice states × en/am at 360, plus the story); `e2e/desktop-practice.spec.ts` desk-practice-{watch,quiz-right,live-outbid,done-won}-{1440,1280,1024}-{en,am} + the 1440 column check; desktop-practice.test (11) |
| 1 (flow, D3) | PASS | practice-room.test "a guest: … Done replaces the page once (seed 2)", "outbid by a bot (seed 3) … replaces to Done lost"; tour-screen.test "step 1: … Skip goes to the free round", "opened bare, or with figures it can't trust"; practice-result.test |
| 1 (clock, D1/D2) | PASS | clock-steps.test (3); tour-screen.test "the note and the samples read /config's phases", "the mock's /config", "no answer from /config", "in Amharic: the resets joined by the board's ፣"; practice-room.test "the clock: Final's 0:30 …" |
| 1 (spec 4, starter parked) | PASS | tour-screen.test "a win: … no starter card"; desktop-practice.test "the heading with the round's chips … no starter card" |
| 1 (spec 5, rule 9) | PASS | practice-room.test "signed in: … your own mask, never a full number", "a guest: … You, no line"; desktop-practice.test "signed in: … your own row and mask"; e2e desk-practice-live-outbid checks the own mask |
| 2 `packages/practice` imports only core-ts, ui, i18n | PASS | `packages/practice` unchanged; `pnpm check-changed` (boundaries lint) 0 errors |
| 3 No real drop, no money | PASS | practice-room.test "opens no socket and sends no request, start to end", "with /config held … no amount on screen", "A5Intro: … no money anywhere"; e2e plays the round offline |
| 4 Every route under 300 kB | PASS | `pnpm size`: max `/` 297.98, `/practice/live` 293.65 |
| 5 Gate | PASS | the table above |

## Tests proven
Each was green, then the behaviour it guards was broken once, the test went red, and the code was restored.
- practice-room.test "signed in: your own row … your own mask" — the own row's line returned null.
- practice-room.test "a guest: … (You, no line)" — the guest's row built with `withYou: true` ("(you)" and a line).
- practice-room.test "a guest: … Done replaces the page once" — the once-guard removed: `router.replace` ran 69 times
  (241 in another run). This was a real bug, found by the test before it was proven; the guard is the fix.
- tour-screen.test "no answer from /config: the note without numbers" — the steps taken from the bundled phases.
- tour-screen.test "the note and the samples read /config's phases" — the samples' reset fixed at "0:30".
- tour-screen.test "opened bare, or with figures it can't trust" — `parseResult` accepting a 0-bid win; then the chips
  drawn without a result.
- tour-screen.test "a bot's win: … under a minute in seconds" — the seconds never used (always minutes).
- desktop-practice.test "step 2: … a wrong pick explains and shakes them" — the desktop group rendered without the ref
  (the shake animated nothing).
- desktop-practice.test "the heading with the round's chips … beside In a real drop" — one fact dropped from the list.

## Screens
All at 360 × 800 (phone) or full page at 1440/1280/1024 (desktop), en and am, each ending in `checkScreen()`.
| Board | State | am | en | Matches? |
|---|---|---|---|---|
| FinPractice | watch | practice-watch-am | practice-watch-en | yes (D2: the reset reads 0:30, the note 5:00 … 0:10 from `/config`) |
| FinPracticeQuiz | quiz-right, quiz-wrong | practice-quiz-{right,wrong}-am | -en | yes (faces in the boards' colours) |
| (A5Intro, F35) | live-intro | practice-live-intro-am | -en | D6 (the intro sheet stays) |
| FinPracticeLive | live-leading, live-outbid | practice-live-{leading,outbid}-am | -en | yes; the name wraps at 360 rather than the board's ellipsis (no cut-off text); Final reads 0:30 (D2) |
| FinPracticeDone | done (bare), done-won, done-lost | practice-done{,-won,-lost}-am | -en | yes; See real drops in place of the starter card (D5); lost = D4 |
| DeskPractice ×4 | watch, quiz-right, live-outbid (signed in), done-won | desk-practice-{state}-{1440,1280,1024}-am | -en | yes (same deviations) |

## Self-review
- Server is right: nothing real is shown or charged; practice reads only `/config` and `/me` (signed in), already held.
- Money: the only amount is Done's `formatEtb(0)`; no `/ 100`, `toFixed`, `parseFloat`; fees, ladders and max spend not shown.
- Clock: the round runs on the engine and the one `useNow(250)` ticker (F35); clock lines through core-ts `formatCountdown`;
  `Date.now()` only at Start and a tap, in the app hook (F35's), never in core-ts.
- Idempotency: none (nothing chargeable).
- New values: the result's `bids` = ladder length − bids left, `s` from Start to the engine's deadline; Done's chips read
  only the parsed URL; the clock note reads `/config`'s phases, the samples the round's own terms.
- Async tests: the room tests wait for the replace and the leader; the lesson tests wait for `/config`'s answer.
- Static export: query params only, `useSearchParams` inside `<Suspense>`; `check-static-export --source` OK.
- Boundaries and privacy: `packages/practice` unchanged; the own row uses `Me.phoneMaskedOwn` only when signed in.
- Copy: every string through `packages/i18n` (practice namespace) in en and am; the new lines drafted for the native review.
- Screens: every state has am and en screenshots (above).
- Docs: plan.md's Files list and AC→tests match the code (updated after the build).

## Gaps
- **Done offline:** the round plays offline (it sends nothing), but Done is a page change: its code loads when the round
  ends. Done's page data is prefetched as the round opens; its JS isn't. The e2e comes back online for the round's last
  stretch.

## For the PM
- **Native Amharic review** of the lines drafted from the boards' words (no board source): `clockNoteAny`, `real4Any`
  (the no-number fallbacks), the chips' plurals, `dSeconds`.
- **Deviations to accept:** D2 (Final's 0:30 in the samples and the phase line, not the board's 0:10 sample), D1 (the clock
  note from `/config`: 5:00 … 0:10), D5 (See real drops in place of the starter card), D6 (the intro sheet stays), the
  phone room's name wrapping at 360.

## Follow-ups
- BidBar's `practice` prop is unused now that practice draws its own bid card (F106's kit; a one-line clean-up).
- Page messages: the practice routes still load the `howItWorks` namespace though nothing on them reads it now.
- Done's code isn't on the round's page: a slow network waits one chunk at the round's end (see Gaps).
- `/practice/live` +6.7 kB: the first-paint skeleton carries all four steps' shapes on every practice route; one per
  route would save about a kilobyte.
