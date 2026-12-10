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
The task gate (the owner, 9 Dec 2026: small tests per task) on `4e0b3e1e` (main at `35706b8e`, F106 not on it yet):
| Check | Result | Command |
|---|---|---|
| lint + typecheck on changed files | PASS (0 errors; 9 warnings, all in files outside the diff) | `pnpm check-changed` |
| the touched Vitest files | PASS 160/160 (11 files: wait, result, desktop-pages, top-bar) | `pnpm vitest run src/features/wait src/features/result src/shell/desktop-pages.test.ts src/shell/desktop/top-bar.test.tsx` (in apps/miniapp) |
| i18n key check | PASS (48 namespaces; the one TODO(am) is admin's, on main) | `node scripts/check-i18n.mjs` |
| Prettier on the diff | PASS | `npx prettier --check …` |
| mock build | PASS | `pnpm build:mock` |
| e2e | PASS: desktop-wait + desktop-result 44/44, desktop-off-phone 16/16 (60/60 on the final build); wait-room, result, desktop-loading, desktop-detail all green in the area run (208 passed; its one red was the off-phone spec without my two routes, fixed above) | `pnpm exec playwright test e2e/desktop-wait.spec.ts e2e/desktop-result.spec.ts e2e/desktop-off-phone.spec.ts e2e/wait-room.spec.ts e2e/result.spec.ts e2e/desktop-loading.spec.ts e2e/desktop-detail.spec.ts --project=static --workers=2` |
| live build | PASS | `pnpm build -- --concurrency=2` |
| size-limit | PASS, every route < 300 kB | `pnpm size` |

Size-limit (kB gzipped; F104/F105's on main in brackets where known): `/` 297.21 (298.16) · `/drops` 295.52 · `/drop`
295.44 · `/me` 293.39 (294.34) · **`/drop/wait` 293.35 (291.93)** · `/drop/live` 292.20 · **`/drop/result` 290.65
(289.28)** · `/me/drops` 287.61 (288.56) · `/winner` 287.27 · `/practice/live` 286.53 · `/drop/joined` 286.12 ·
`/drop/bids` 284.88 · `/me/wallet` 284.56 · `/me/transactions` 283.90 · `/winners` 283.55 · `/legal/terms` 282.56 ·
`/claim/status` 281.16 · `/claim` 281.05 · `/how-it-works` 280.24 · `/legal/privacy` 279.90 · `/help` 279.83 ·
`/me/notifications` 278.45 · `/claim/called` 278.35 · `/me/limits` 277.02 · `/fairness` 276.94 · `/practice` 275.94 ·
`/practice/quiz` 275.92 · `/practice/done` 275.61 · `/story` 273.89 · `/welcome` 273.15 · `/drop/joining` 270.32 ·
`/login/code` 267.56 · `/login` 267.54 · `/signup` 267.54.
- `/drop/wait` +1.4 and `/drop/result` +1.4: each page's skeleton (its shapes and CSS module) and the switch; the boards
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
| 6 Every route < 300 kB | PASS | `pnpm size`: largest `/` 297.21 |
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
| desktop-result.test "What happens now…" | step 2 without `claimCallBack.s2` (the first version); after the owner's wording: step 3 without its sub `desk.deliveryB` |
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
- **Async tests:** the unit tests wait for the server's values (`findBy…` on the figures), the e2e waits for the landed
  page (h1, the clock, the rows) before measuring.
- **Static export:** no new route; query params; the desktop bodies are lazy chunks; the build writes the same HTML.
- **Boundaries and privacy:** handles only (the winner's handle); no phone number on either board.
- **Copy:** every string in `wait.desk` / `resultStates.desk` (en + am from the board files by script) or reused
  approved keys; "Sound off" am flagged for native review (D12).
- **Screens:** every row of the plan's table has en and am at its widths (e2e/screenshots, checkScreen passing).
- **Docs:** the plan's Files and AC→tests updated to the code (fee-line dropped, page-messages untouched, the off-phone
  spec touched).

## Review
PENDING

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
PENDING
