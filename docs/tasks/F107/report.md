# F107 — Report

## Review brief
- **What:** from 1024 px the waiting room (`/drop/wait`) and the result (`/drop/result`) are desktop pages, from the
  owner's Desktop row 4 boards (DeskWaiting, DeskResultWon, DeskResult). Below 1024 px both phone pages are unchanged.
  The kit You're in pop-up was split into **F107b** (plan S1: F95 has no done step inside the pop-up).
- **Waiting room:** `wait/wait-screen.tsx` keeps the gate, the socket, the reads, the entry latch and the top-up sheet,
  and switches to `wait/desktop/desktop-wait.tsx` (lazy, `LazyBoundary`; holding `wait-skeleton.tsx`; on a failure the
  phone body). The board: the stage with the big countdown (core-ts on the pong offset, the shared ticker), Sound on/off,
  counts behind launch mode, Before it starts (`wait/cover.ts`, shared with the phone), What your bids cost (max spend,
  the ladder), How the clock works (`clock-steps.ts`), Practice and Leave.
- **Result:** `result/result-screen.tsx` keeps its reads and view and switches to `result/desktop/desktop-result.tsx`
  (lazy; holding `result-skeleton.tsx`). Won: the dark card (worth, you spent, players, F103's entry + bids line),
  What happens now (the phone's first claim step, then the board's call and delivery lines: the owner's "Yes, use it",
  D1), share, every bid. Didn't win: the winner and their spend, your
  spend and bids, the balance line, Find your next drop, every bid, Take it easy (safer play only), Your next chance.
  Cancelled, no winner and pending: the phone's content in the two-column frame.
- **Outside owns:** `shell/desktop/top-bar.tsx` (+ test: `SECTION_OF` for the two routes, D14), `e2e/desktop-off-phone.spec.ts` (two visits),
  `shell/desktop-pages.ts` (+ test), `docs/tasks/F107b/` (the split).
- **Risk:** the countdown and the move to the live room (live/clock), every figure is the server's (money), `/` near the
  300 kB gate, lane A's edits to the same shell files. **Decisions:** auto-approved plan S1, D1–D16 (lane mode).
  **Not done:** the kit pop-up (F107b), the Reminder row, "You led for", "5 of 10" bids (not served).

## Automated gate
The task gate (the owner, 9 Dec 2026: small tests per task). Final run on `219fde8c` (the review fixes `f90420be` and
`git merge main` at `35706b8e`: docs only, no conflict; F106 not on main yet); the first run was on `4e0b3e1e`.
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; 9 warnings, all in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files | PASS 164/164 (11 files: wait, result, desktop-pages, top-bar) | `pnpm vitest run src/features/wait src/features/result src/shell/desktop-pages.test.ts src/shell/desktop/top-bar.test.tsx` (in apps/miniapp) |
| i18n key check | PASS (48 namespaces; the one TODO(am) is admin's, on main) | `node scripts/check-i18n.mjs` |
| Prettier on the diff | PASS | `npx prettier --check …` |
| mock build | PASS | `pnpm build:mock` |
| e2e | PASS 224/224: desktop-wait, desktop-result, desktop-off-phone, wait-room, result, desktop-loading, desktop-detail | `pnpm exec playwright test e2e/desktop-wait.spec.ts e2e/desktop-result.spec.ts e2e/desktop-off-phone.spec.ts e2e/wait-room.spec.ts e2e/result.spec.ts e2e/desktop-loading.spec.ts e2e/desktop-detail.spec.ts --project=static --workers=2` |
| live build | PASS | `pnpm build -- --concurrency=2` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit (kB gzipped; F104/F105's on main in brackets where known): `/` 297.21 (298.16) · `/drops` 295.52 · `/drop`
295.44 · `/me` 293.39 (294.34) · **`/drop/wait` 293.35 (291.93)** · `/drop/live` 292.20 · **`/drop/result` 290.82
(289.28)** · `/me/drops` 287.61 (288.56) · `/winner` 287.27 · `/practice/live` 286.53 · `/drop/joined` 286.12 ·
`/drop/bids` 284.88 · `/me/wallet` 284.56 · `/me/transactions` 283.90 · `/winners` 283.55 · `/legal/terms` 282.56 ·
`/claim/status` 281.16 · `/claim` 281.05 · `/how-it-works` 280.24 · `/legal/privacy` 279.90 · `/help` 279.83 ·
`/me/notifications` 278.45 · `/claim/called` 278.35 · `/me/limits` 277.02 · `/fairness` 276.94 · `/practice` 275.94 ·
`/practice/quiz` 275.92 · `/practice/done` 275.61 · `/story` 273.89 · `/welcome` 273.15 · `/drop/joining` 270.32 ·
`/login/code` 267.56 · `/login` 267.54 · `/signup` 267.54.
- **After `git merge main` with F106 in** (`70db8804`, conflicts in desktop-pages.ts + test, top-bar.tsx and
  desktop-off-phone.spec.ts, both sides kept): Vitest wait + result + shell 234/234, check-changed 0 errors, e2e
  desktop-wait, desktop-result, wait-room, result green (108 passed); desktop-off-phone 17/17 after fixing my merge's one
  missed line (`live` → `visit.live` in `phoneLoad`, outside the conflict hunk; e2e isn't in check-changed's typecheck). Size on the merged live build, every
  route < 300 kB: `/` 297.55 · `/drops` 295.87 · `/drop` 295.78 · `/drop/live` 295.28 · `/me` 293.73 · **`/drop/wait`
  293.69** · **`/drop/result` 291.17** · `/me/drops` 287.96 · `/winner` 287.61 · the rest ≤ 286.99.
- `/drop/wait` +1.4 and `/drop/result` +1.5 (290.65 before the review fixes' `Announce`): each page's skeleton (its shapes and CSS module) and the switch; the boards
  are lazy chunks. Every other route about −1 kB: Turbopack regrouped the shared shell chunks (no F107 code in `/`).
  Lane A's F106 adds `/drop/live`'s desktop on top: the PM's run on main after both merges is the one to watch.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 Boards matched at 1440/1280/1024, en + am, `checkScreen` | PASS for the waiting room, won and didn't win; the kit pop-up split into F107b (S1) | `e2e/desktop-wait.spec.ts` `desk-wait-ready-{1440,1280,1024}-{en,am}` + 7 states at 1440; `e2e/desktop-result.spec.ts` `desk-result-{won,lost}-{1440,1280,1024}-{en,am}` + 6 states at 1440 (44/44); deviations below |
| 2 Clock: core-ts with the server offset; the reset steps from the API | PASS | desktop-wait.test "from 1024 px the board: the countdown on the server's clock…" (offset −90 s → 5:16:00), "How the clock works…"; clock-steps.test (3) |
| 3 Money: max spend, the ladder, You spent, the balance after are the API's via formatEtb; nothing summed | PASS | desktop-wait.test "the server's money…"; desktop-result.test "the dark card…", "no entry + bids line when the ladder doesn't add up…", "the winner and their spend… the balance from the server's wallet" |
| 4 Phase 1: no Top up ›, no Reminder, no Take it easy without saferPlay, no telebirr wording | PASS | desktop-wait.test "phase 1: no Top up, no reminder line…", "phase 2 (top-ups on)…"; desktop-result.test "the ways on… phase 1: no Take it easy", "with safer play on…"; e2e `desk-wait-*` (no Top up, no sms row) and `desk-wait-topup-*` |
| 5 Below 1024 px both phone pages unchanged | PASS | `e2e/wait-room.spec.ts`, `e2e/result.spec.ts` green in the area run; desktop-wait.test / desktop-result.test "narrower than 1024 px…"; the off-phone spec: at 360 neither page fetches a desktop chunk or desktop CSS |
| 6 Every route < 300 kB | PASS | `pnpm size` (final): largest `/` 297.21 |
| 7 The task gate green, small tests only | PASS | the gate table above |

## Tests proven
Each broken once, seen red, restored (`breakit.py` patched the source, ran the one Vitest file, restored it):
| Test | What was broken |
|---|---|
| desktop-pages.test "the waiting room and the result for everyone (F107)…" + the list test | `"/drop/wait"` renamed in `DESKTOP_PAGES` → both red |
| top-bar.test "in the waiting room Drops is its section, on a result My drops (F107 plan D14)" | `SECTION_OF["/drop/result"]` → `/drops` |
| clock-steps.test "draws the board's five rows…" | the last row's word as "then"; HOT left out of the tones (each red) |
| clock-steps.test "follows another drop's resets and kinds…" | every row drawn as 1:00 (not the phase's `resetS`) |
| clock-steps.test "one phase is the first; a null kind… is grey…" | a null kind drawn red |
| desktop-wait.test "from 1024 px the board: the countdown on the server's clock…" | BigClock fed `serverOffsetMs={0}` (5:14:30, not 5:16:00) |
| desktop-wait.test "the server's money…" | priceSub's max spend = `maxSpendSantim − entryFeeSantim` |
| desktop-wait.test "phase 1: no Top up, no reminder line…" | Before showed Top up whenever short; WaitingRoom passed `openTopup` regardless of `flags.topup` (each red) |
| desktop-wait.test "launch mode hides the people in…" | `hidden = false` |
| desktop-wait.test "Sound on/off…" | `aria-checked={!sound}` |
| desktop-wait.test "the ways out…" | Leave to `/me/drops/` |
| desktop-wait.test "How the clock works…" | only the first phase's step drawn |
| desktop-wait.test "narrower than 1024 px…" | `if (true)` instead of `if (desktop)` |
| desktop-wait.test "a desktop chunk that fails…" | the phone branch kept `lg:hidden` after the failure (breaking the LazyBoundary fallback alone stays green: after a failure `useDesktopLayout` is false and the plain phone branch renders, which is what the test checks) |
| desktop-result.test "the dark card…" | You spent tile = `spentSantim − entryFeeSantim` |
| desktop-result.test "no entry + bids line when the ladder doesn't add up…" | the note fed a fixed 1500 spend |
| desktop-result.test "launch mode hides a small player count" | Players shown for any count > 0 |
| desktop-result.test "What happens now…" | step 2 without `claimCallBack.s2` (the first version) |
| desktop-result.test "once delivered…" | the button always to `/claim` |
| desktop-result.test "the winner and their spend…" | balance shown as balance − spent; the lost view drawing Won (each red) |
| desktop-result.test "no winner's spend line without the server's figure" | `!== undefined` instead of `!= null` |
| desktop-result.test "the ways on… phase 1: no Take it easy" | Take it easy always drawn |
| desktop-result.test "with safer play on…" | `!flags.saferPlay` |
| desktop-result.test "Your next chance: the next 4 scheduled drops…" | `slice(0, 1)` (removing the client-side sort stays green: the mock serves `upcoming` soonest first, as the server does; the sort is defensive) |
| desktop-result.test "cancelled: …the support row beside it" | the left column's phone body with its own support row (no `bare`): two rows |
| desktop-result.test "the outcome is announced…" | the region left empty |
| desktop-result.test "narrower than 1024 px…" | `if (true)` instead of `if (desktop)` |
| desktop-result.test "a desktop chunk that fails…" | the phone page kept `lg:hidden` after the failure |
| clock-steps.test "draws the board's five rows… (FINAL red…)" (review L1) | FINAL drawn amber |
| desktop-wait.test "started while the desktop chunk is still on its way…" (review L2/Q5) | Leaving's desktop skeleton without the live room's heading |
| desktop-wait.test "phase 2 (top-ups on)…" (review M1) | Top up passing the shortfall + ETB 100 (the sheet opens on ETB 200) |
| desktop-wait.test "How the clock works…" (review S3) | the board's sample resets (1:00 · 0:45 · 0:30 · 0:20 · 0:10) fed to `clockSteps` |
| desktop-wait.test "with launch mode off…" (review Q3) | the display hard-wired to the before-/config fallback |
| desktop-wait.test "two days out…" (review Q4) | the days line's text removed; the days left out of the timer's name (each red; hiding the span alone stays green: the check reads its text) |
| desktop-result.test "the outcome is announced: the polite region is on the page before…" (review note) | the region rendered with its text in it |
| desktop-result.test "the didn't-win board reads no bids…" (review Q1) | `!desktop` dropped from the bids read's `enabled` |
| desktop-result.test "What happens now…" (the owner's wording, `048a1c18`) | step 3 without its sub |

## Screens
Every state in en and am, `checkScreen` passing (overflow, cut-off text, 48 px targets, Amharic ≥ 13 px / 1.5, axe);
files in `e2e/screenshots/` (not committed).
| Board | States | Matches? |
|---|---|---|
| DeskWaiting (Desktop · Waiting room) | `desk-wait-ready-{1440,1280,1024}`; at 1440: short, none, topup (phase 2: Top up › opens the sheet), days, moved, offline, loading | Yes in phase 1: no Reminder row, no Top up › (flags). The clock steps are the mock drop's own phases (5:00 · 3:00 · 1:00 · 0:30 · 0:10), not the board's sample; the photo is the mock's placeholder |
| DeskResultWon (Desktop · Result · you won) | `desk-result-won-{1440,1280,1024}`; at 1440: won-claimed (See prize status, no steps) | Yes: What happens now has the board's call and delivery lines (the owner's answer, D1); step 1 the phone's line without the board's sub; the support row under the card (a carry-over) |
| DeskResult (Desktop · Result · didn't win) | `desk-result-lost-{1440,1280,1024}`; at 1440: lost-safer (Take it easy) | Yes, without "You led for" and with Your bids as a number (D3); Take it easy only with safer play on; Your next chance shows the mock's one other scheduled drop (4 across with more) |
| (no board: D15) | at 1440: cancelled, no-winner, pending, loading | The phone's content in a card on the left, the support row on the right; loading the desktop skeleton |

## Self-review
- **Server is right:** nothing new charges; every figure is a server answer (the snapshot / REST drop, `you`, the result,
  the wallet read the top bar already makes); the balance line waits for the wallet (no line until known).
- **Money:** santim end to end, `formatEtb` at render only; no `/ 100`, `toFixed`, `parseFloat` in the source diff; max
  spend, the ladder, the first fee and the cover come from the drop / `readiness`; the entry + bids line only when
  core-ts's running total equals `spentSantim` (F103's rule).
- **Clock:** the big countdown is core-ts `remainingMs` + `countdownParts` on the pong offset and the shared `useNow`;
  the clock steps are the drop's own `phases` through `formatCountdown`; no `Date.now()` or `setInterval` added (the one
  `Date.now()` in result-screen.tsx is main's polling pace).
- **Idempotency:** no new action; the top-up sheet is the phone's (its key at the tap).
- **New values:** `entryPaidSantim`, `maxSpendSantim`, `spentSantim`, `winnerSpentSantim`, the wallet balance: each read
  where it is shown (unit tests feed odd values and break each one).
- **Async tests:** the unit tests run the fake clock past the reads and the socket (`run(50)` / `run(500)`), then assert
  the server's values; the e2e waits for the landed page (h1, the clock, the rows) before measuring.
- **Static export:** no new route; query params; the desktop bodies are lazy chunks; the build writes the same HTML.
- **Boundaries and privacy:** handles only (the winner's handle); no phone number on either board.
- **Copy:** every string in `wait.desk` / `resultStates.desk` (en + am from the board files by script) or reused
  approved keys; "Sound off" am flagged for native review (D12).
- **Screens:** every row of the plan's table has en and am at its widths (e2e/screenshots, checkScreen passing).
- **Docs:** the plan's Files and AC→tests updated to the code (fee-line dropped, page-messages untouched, the off-phone
  spec touched).

## Review
Panel of five, launched on `a5f6d573` (spec-verifier, quality-reviewer and design-match read `048a1c18`, the owner's
delivery wording, as it landed during their run). Verdicts: spec PASS, quality PASS, money PASS, live-clock PASS,
design-match FAIL on one MAJOR (fixed). The review-fix commit `f90420be` is **not re-reviewed** (lane rule: one pass).
| # | Finding | Severity | Outcome |
|---|---|---|---|
| design D1 | The days state: "Starts in" runs into the 190 px photo | MAJOR | Fixed: the board's 168 px (`f90420be`); e2e `desk-wait-days-*` re-shot |
| design D2 | The Sound pill 5 px from the stage edge | MINOR | Fixed: 16 px |
| design D3 | A landscape photo could reach the pills at 1024 | MINOR | Fixed: at most 240 px wide |
| design D4 | Two lost tiles leave room on the right | NIT | Kept: the board's tile width (D3 drops "You led for") |
| design D5 | The every-bid chevron's gap | NIT | Kept (the kit icon) |
| live L1 | FINAL's dot orange; the room's clock is red in FINAL | MINOR | Fixed: FINAL red (design-spec §2.5 over the board); clock-steps.test red then green |
| live L2 / quality Q5 | No test for started while the desktop chunk loads; the router mock couldn't see `replace` | MINOR | Fixed: desktop-wait.test "started while the desktop chunk is still on its way…" (one shared `replace`; the chunk held) |
| live L3 | No unit test for the socket going quiet while online | MINOR | Follow-up (the e2e offline state dims; `stale` is the phone's rule, its tests cover it) |
| live L4 | The timer's name splits core-ts's text | NIT | Kept |
| live note / quality note | The desktop region mounts with the outcome in it: not read out | (a11y) | Fixed: `Announce` writes the outcome after mounting; desktop-result.test "the outcome is announced: the polite region is on the page before…" (a MutationObserver), red then green |
| money M1 | The top-up amount not asserted | MINOR | Fixed: the phase-2 test checks the sheet opens on ETB 100 |
| money M2 | The lost balance line uses the cached wallet | MINOR | Accepted: the same figure as the top bar, kept by the bid answers and `you`; a loser's balance doesn't change at the end; F75 forbids a read at that shared moment. Edge case (spent on another device, cache unmarked) noted |
| money M3 | `wait.desk.priceSub`, `resultStates.desk.lostSub`, `lostNote` not in money-copy.md | MINOR | Follow-up for the PM (money-copy.md is outside `owns` and lane A adds §19: record after both merge; the lines match the boards character by character) |
| money M4 | Expected amounts built with a formatter copy | MINOR | Partly: the clock rows, the top-up chip and priceSub are literal; the rest kept |
| quality Q1 | The desktop lost view still reads the latest bids | MINOR | Fixed: not on desktop (after a failed chunk the phone reads them); desktop-result.test "the didn't-win board reads no bids…" red then green |
| quality Q2 | An empty aside without a code | MINOR | Fixed: `support` is null without a code (unreachable by code today, no test) |
| quality Q3 | Launch mode tested only at the fallback's values | MINOR | Fixed: desktop-wait.test "with launch mode off…" (12 players show), red when the display is hard-wired |
| quality Q4 | The e2e days check matched any "2" | MINOR | Fixed: `[data-days]` = wait.days for 2, the timer's name starts with it; unit test "two days out…" |
| quality Q6 | won/lost without data falls to an empty card | NIT | Kept (unreachable: `resultView`) |
| quality Q7 | Self-review said `findBy` | NIT | Fixed below |
| spec S1 | README's F107 row still `in_progress`, kit pop-up, no F107b row | MINOR | For the PM (lane mode: the PM owns README) |
| spec S2 | The gate table predates `048a1c18` | MINOR | Fixed: the final gate below |
| spec S3 | The clock rows checked by a regex | MINOR | Fixed: the exact rows from the snapshot's phases (5:00 · 3:00 · 1:00 · 0:30 · 0:10) |
| spec S4 | No assertion for "no telebirr wording" | MINOR | Fixed: the phase-1 test |

## Deviations from the design
- **No Reminder row, no Top up ›** on the waiting room in phase 1 (spec; `flags.topup` off). Top up › appears with
  top-ups on (`desk-wait-topup-*`).
- **What happens now:** steps 2 and 3 are the board's ("We call you within 24 hours" / "To agree on the address and
  time.", "Free delivery" / "In Addis Ababa. Outside Addis by courier, also free."): the owner's answer to F99's question,
  10 Dec 2026 ("Yes, use it", relayed by the PM). Step 1 stays the phone's approved "Check your name and phone" without
  the board's "Today, takes a minute." (not delivery wording; the PM: nothing else changes). PM call if step 1 should
  follow the board too.
- **Didn't win:** no "You led for" tile and "Your bids" as a number (neither the lead time nor `maxBids` is on the
  result; plan D3). The cards in Your next chance are F94's `WeekTile` without bells (the owner's standing call).
- **The support row** (Problem with this drop?) stays under the actions on every result (a carry-over the board omits).
- **Leave the waiting room** goes to `/drops/` (the board's link, the top bar's section).

## Contract requests
None.

## Follow-ups
For the PM (non-blocking):
- **F107b**: the kit You're in pop-up (both of F95's DeskJoinDone boards), split here (plan S1): add its board row; its
  spec carries the open questions (the button target, the reminder promise, the join answer's numbers in a pop-up).
- **README**: the F107 row (status, title without the kit pop-up) and F107b's row (lane mode: yours).
- **money-copy.md** (review M3): record `wait.desk.priceSub`, `resultStates.desk.lostSub`, `resultStates.desk.lostNote`
  (and the delivery lines `resultStates.desk.callT/callB/deliveryT/deliveryB`) as the owner's boards' lines, after F106's
  §19 lands.
- **Step 1 of What happens now**: kept the phone's "Check your name and phone" without the board's "Today, takes a
  minute." (not delivery wording). Your call whether it follows the board too.
- **"Sound off" am** ("ድምፅ ጠፍቷል") isn't on the board (D12): native review.
- Code: a unit test for the socket going quiet while online on the desktop clock (review L3); the lost balance line's
  edge case (another device's spend with an unmarked cache, review M2).
- The mock's cancelled drop shows the literal "[CANCEL REASON]" (fixture data, not UI copy).
- With F106 on main, leaving the waiting room for the live room at desktop width could show F106's `RoomSkeleton`
  instead of this page's skeleton with the room's heading (plan D16 predates it): a smoother hand-off, small.
