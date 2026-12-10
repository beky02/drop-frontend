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
  What happens now (the phone's approved claim lines, D1), share, every bid. Didn't win: the winner and their spend, your
  spend and bids, the balance line, Find your next drop, every bid, Take it easy (safer play only), Your next chance.
  Cancelled, no winner and pending: the phone's content in the two-column frame.
- **Outside owns:** `shell/desktop/top-bar.tsx` (+ test: `SECTION_OF` for the two routes, D14), `e2e/desktop-off-phone.spec.ts` (two visits),
  `shell/desktop-pages.ts` (+ test), `docs/tasks/F107b/` (the split).
- **Risk:** the countdown and the move to the live room (live/clock), every figure is the server's (money), `/` near the
  300 kB gate, lane A's edits to the same shell files. **Decisions:** auto-approved plan S1, D1–D16 (lane mode).
  **Not done:** the kit pop-up (F107b), the Reminder row, "You led for", "5 of 10" bids (not served).

## Automated gate
PENDING

## Acceptance criteria
PENDING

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
| desktop-result.test "What happens now…" | step 2 without `claimCallBack.s2` |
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
PENDING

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
- **What happens now** keeps the phone's approved claim lines (the owner's open copy question, spec Decided; plan D1), not
  the board's "Today, takes a minute." / "within 24 hours" / "Free delivery" lines.
- **Didn't win:** no "You led for" tile and "Your bids" as a number (neither the lead time nor `maxBids` is on the
  result; plan D3). The cards in Your next chance are F94's `WeekTile` without bells (the owner's standing call).
- **The support row** (Problem with this drop?) stays under the actions on every result (a carry-over the board omits).
- **Leave the waiting room** goes to `/drops/` (the board's link, the top bar's section).

## Contract requests
None.

## Follow-ups
PENDING
