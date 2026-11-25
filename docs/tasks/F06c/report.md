# F06c — report

## Review brief

- **C9a in the room** (`features/live/room-state.ts`, `live-room-screen.tsx`): quick chips ETB 50/100/200 within
  `GET /wallet`'s `topupRoomSantim`; the button names the smallest chip covering `you.nextFeeSantim − balanceSantim`;
  a room under the shortfall → locked "Top up to bid" + `topup.full`; phase 4 → locked, no chips, paused line. Chips and
  button open F07b's `TopupSheet` (always mounted, memoised) with that amount; `onPaid` = `useLiveResync`; focus back to
  the bar's button.
- **The sheet** (`features/topup/topup-sheet.tsx`): `finalPhase` hides the offer unless a top-up runs or an order waits.
- **Live client** (`packages/live/src/client.ts`): a `resync()` asked while a `sub` awaits sends one more after its
  snapshot (F07b review L2); F07a's resync test updated to the new rule.
- **Demo sim** (`lib/live-demo/sim.ts`): pushes the user's `you` when the mock's balance moves without a bid.
- **Risk:** money shown before the server (it isn't: the bar reads `you`; B4 only on PAID); the re-sub race; the
  sim's 100 ms watch pushing duplicates; the sheet staying open into phase 4.
- **User's gate answers:** F7/AC 3 → F06i (blocked on request 015); B2 and B3 taken; no contract sync.
- **Not done yet:** `pnpm verify` and the C9a screenshots — `next build` fails in this session (Google Fonts, then a
  Turbopack worker panic), not from the diff; the gate runs once builds work. Out of scope: F7, A4b's move onto B2.

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint, unit (api 1,254, config 57, i18n 19, ui 495, live 222, miniapp 1,050), golden, i18n keys, prettier | PASS | `pnpm check` (25 Nov, on `ea7757a` + the e2e states) |
| scripts + e2e unit tests (serve-static, fake-live-server) | FAIL ×20, environment | the same run: `connect EADDRNOTAVAIL 127.0.0.1` during a local port exhaustion; they passed on main at the session start |
| static export build, size-limit, Playwright e2e, axe | NOT RUN | `pnpm run build:mock` fails here: first "Failed to fetch Inter from Google Fonts", then a Turbopack panic ("node process exited before we could connect to it"); each attempt leaves thousands of local sockets in TIME_WAIT |

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1. C9a's chips and button open the top-up sheet with the chosen amount; after a credited top-up the room shows the server's balance and the bid button is ready | unit-proven; screens pending | `room-topup.test.tsx` (3 tests), `room-state.test.ts` C9a (7), `client.test.ts` B2, `sim.test.ts` B3 — all pass |
| 2. No chips in phase 4: "Top-ups are paused in the final phase" | unit-proven; screens pending | `room-topup.test.tsx` (2 tests), `room-state.test.ts` final phase, `topup-sheet.test.tsx` F06c (3) |
| 3. F7 | moved to F06i | gate B1; request 015 not raised |

## Screens

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| C9a | topup, final, full, sheet, chip, sheet-final, done, back | pending | pending | not checked: no build |

## Review findings

One pass on `5e571be` (seven reviewers; `design-match` waits for the screenshots). Verdicts: spec, quality,
live-clock, perf, contract PASS; money FAIL (M1), a11y FAIL (A1). Fixes are in the commit after this report's
"verifying" commit and were **not re-reviewed** (each proven by a test, below).

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| M1 | money (quality Q5) | MAJOR | G4's priced "Try again" still offered when a top-up fails after phase 4 started | fixed: `States` `paymentFailed` takes an optional `onRetry` (story `G4NoRetry`); the sheet drops it in the final phase, "Change amount" → B2's paused line |
| A1 | a11y | MAJOR | focus falls to the page when the final phase (or the server's refusal) removes B2's controls | fixed: "paused" is its own `Sheet` step, so the title takes focus |
| A4 | a11y | MINOR | focus falls to the page when the bar's chips unmount under it | fixed: `QuickTopup` hands focus to the bar's button |
| S1 | spec (quality Q1) | MINOR | the F06c sheet test block was in the file twice | fixed: one copy |
| M4 | money (spec S3, contract note, quality note) | MINOR | a room between chips could name a chip below the shortfall | fixed: only a covering chip is named, else `full` (+ the room-ETB-175 case) |
| M3 | money | MINOR | a fixture's 9-bid spend (13800) contradicts the golden ladder (12800) | fixed |
| L1 | live-clock (quality Q3) | MINOR | the final-phase rule written twice (bar and sheet) | fixed: `isFinalPhase` in `room-state.ts`, used by both |
| L3 | live-clock | MINOR | the interim `you` between the two answers isn't pinned | fixed: asserted (ETB 4 until the second answer) |
| Q2 | quality | MINOR | the running-top-up test's "not paused" check could never fail | fixed: asserts the exact waiting line and the busy Pay button |
| Q6 | quality | MINOR | `const all = useT()` naming | fixed: `useT("topup")` |
| S2, S4, C1, C2, C4, M2 | spec, contract, money | MINOR | stale docs (plan AC row, spec body, backlog, request 015, contract requests section, backlog M3 row) | fixed |
| A2 | a11y | MINOR | the bar's chips announce as toggles though a tap opens a dialog | follow-up: an action mode for `AmountChips` (kit) |
| A3 | a11y | MINOR | the locked "Top up to bid" isn't linked to the hint that says why | follow-up: `BidButton` `aria-describedby` (kit; also true of the final-phase state before F06c) |
| L2 | live-clock | MINOR | the B2 test covers the happy path only (socket dropped, NOT_FOUND) | follow-up: two client tests (traced correct by the reviewer) |
| L4 | live-clock | MINOR | the extra `sub` also goes when the awaited snapshot shows an end | follow-up |
| Q4 | quality | MINOR | the bar reads `/wallet` beside `useRoomUser`'s read | follow-up: `useRoomUser` returns `topupRoomSantim` (a file outside this task) |
| P1 | perf | MINOR | `TopupSheet` in `/drop/live`'s first load (estimated +5.8 kB) | follow-up: the backlog's lazy-load row, widened to the live room |
| P2, S5 | perf, spec | MINOR | no size-limit figure, screens or e2e yet | open: the gate, once builds work |
| C3 | contract | MINOR | the demo sim's extra `you` on a credit isn't what the real server sends | accepted: plan B3 (mock-only, documented in `sim.ts`); the tests prove the re-sub path |
| C5 | contract | MINOR | contract drift 0.12.1 → 0.12.2 (wording) | per gate B4: its own sync PR |
| P3 | perf | MINOR | the poll loop doesn't pause while hidden (F07b) | existing follow-up |

Notes: live-clock asks whether two balances on screen for one round trip after PAID (the bar's old `you`, B4's new
balance) is acceptable — it is the server's word each time (rule 2) and B4 says the order's balance; a11y notes the
`full` line ("can't take a top-up") overstates a room between the shortfall and ETB 50 — the backlog's product row M3.

## Self-review

- **Server is right:** the bar reads only `you` (or the REST fallback); C9a stays until the re-sub's `you` (room test:
  the bar unchanged after telebirr took the payment, before PAID); B4 only on PAID with `balanceAfterSantim`; the
  wallet is invalidated by F07b's flow, never patched.
- **Money:** santim end to end; `formatEtb` only at render; no `/ 100`, `toFixed`, `parseFloat` in the diff; the chips
  are A4b's presets (not fees), capped at the server's `topupRoomSantim`; the shortfall is `you`'s fee − balance.
- **Clock:** the final phase is `live.phase` (the store's server-offset clock); no `Date.now()`, timer or interval added
  outside the demo sim's existing 100 ms watch.
- **Idempotency:** F07b's flow makes the key at the sheet's Pay tap; the room test asserts one create with one key.
- **New values:** `topupRoomSantim` feeds only the chips and `full`; `neededSantim` is the tapped chip or the button's
  amount, and the sheet selects that chip within its own room (never above it).
- **Async tests:** the room tests run the fake timers until the re-sub's `you` before asserting "Bid back".
- **Static export:** nothing new (no Next APIs); the route still reads `?id=` in `<Suspense>`.
- **Boundaries and privacy:** `features/live` imports `features/topup` (app-internal); `packages/live` unchanged in its
  imports; no phone numbers.
- **Copy:** no new strings; `live.quickTopup`, `topup.full`, `live.finalTopupPaused` exist in am and en.
- **Screens:** not taken yet — the build can't fetch Inter from Google Fonts (no outbound network from this session).
- **Docs:** plan's Files list matches the diff plus `e2e/live-room.ts`'s opener option (`wallet`).

## Tests proven

| Test | What was broken to see it fail |
| --- | --- |
| `room-state.test.ts` › "the chips within the wallet's room (F06c D3)…" (and "a room under the shortfall…") | chips from the contract's maximum instead of `topupLimit(topupRoomSantim)`: 2 failures |
| `room-state.test.ts` › "a room under the shortfall or under the smallest chip…" | the `limit < shortfall` guard removed: green at first (no case with a shortfall over ETB 50); the ETB 150-fee case added, then 1 failure |
| `topup-sheet.test.tsx` › "the phase starts while B2 is open: nothing is offered…" | `finalPhase` not wired (the test written first): 1 failure |
| `topup-sheet.test.tsx` › "an order telebirr may still pay can still be checked…" | `paused` without `!action`: green at first ("Check again" stays either way); strengthened to assert the pending line stays, then 1 failure |
| `room-topup.test.tsx` › "the button opens B2 with ETB 50; the server's PAID asks the socket again…" | `onPaid` not wired (no re-sub): 1 failure; `returnFocus` removed: 1 failure |
| `room-topup.test.tsx` › "a chip opens B2 with that amount" | a chip opening the sheet with the button's amount: 1 failure |
| `room-topup.test.tsx` › "the chips within the wallet's room…" | `topupRoomSantim` always null in the bar: 1 failure |
| `room-topup.test.tsx` › "the final phase starting while B2 is open…" | `finalPhase={false}` on the room's sheet: 1 failure |
| `room-topup.test.tsx` › "phase 4: no chips, the button locked…" (and the one above) | `room-state.ts` without its final-phase check: 2 failures |
| `client.test.ts` › "a resync asked while a sub awaits: one more sub once its snapshot is in…" | the re-ask on the snapshot removed: 1 failure (1 sub); the flag not cleared by the next `sub`: 1 failure (201 subs, a loop) |
| `sim.test.ts` › "a top-up the mock credits reaches the room…" | the balance check not called from `watch`: 1 failure; `you()` not recording the balance: 2 failures (also "the user's 201 reaches the room as bid then you": a duplicate `you`) |
| `sim.test.ts` › "a join through the mock is pushed as registered…" (F06h, kept) | the join not recording the balance: 1 failure (an extra `you` after `registered`) |
| `topup-sheet.test.tsx` › "A1: focus on Pay when the phase starts…" and "A1: the server's TOPUP_CLOSED_FINAL_PHASE…" | before the fix: 2 failures, focus on `<body>`; after: pass |
| `topup-sheet.test.tsx` › "M1: a top-up that fails after the phase started…"; `States.test.tsx` › "without onRetry…" | before the fix: "Try again · ETB 100" present (2 failures); after: pass |
| `room-topup.test.tsx` › "A4: the final phase removing the chips with focus on one…" | before the fix: focus on `<body>`; after: pass |
| `room-state.test.ts` › "a room under the shortfall…" (the room-ETB-175 case) | before the fix: `{ amountSantim: 10000 }` (1 failure); after: pass |
| `topup-sheet.test.tsx` › "a top-up already running finishes…" (Q2, strengthened) | fails if "paused" is shown under a running top-up (the exact waiting line and the busy button asserted) |
| `client.test.ts` › the B2 test (L3, strengthened) | asserts the first answer's `you` (ETB 4) between the two answers |
