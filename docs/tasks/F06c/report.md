# F06c — report

## What changed

- C9a in the live room: quick top-up chips (ETB 50/100/200 within the wallet's room) and the button open F07b's
  top-up sheet with that amount; the room re-subscribes on the server's PAID and turns back to "Bid" from its `you`.
- No top-ups in the final phase, in the bar and in an open sheet (including G4, which loses its priced retry).
- `packages/live`: a re-sub asked while a `sub` awaits is sent after that answer (F07b review L2).
- The `pnpm dev` demo drop pushes the user's new balance after a top-up the mock credits.
- F7 and AC 3 split into F06i, blocked on contract request 015.

## Deviations from the design

- C9a's chips use A4b's three presets (50/100/200), not B2's four: "quick" chips, one row in the pinned bar; the button
  already rounds the shortfall to these (plan D2). No frame exists to compare.
- A room under the shortfall (or no chip within it that covers it) shows the locked "Top up to bid" with B2's
  `topup.full` line, as A4b does; the product row M3 (backlog) asks whether to offer the shortfall instead.

## Contract requests

None for F06c. F7's [015](../../contract-requests/015-reality-check-flag.md) moved with F7 to F06i (`proposed`, not
raised with drop-backend).

## Follow-ups

Copied to `docs/tasks/BACKLOG.md` under "From F06c": A2, A3 (kit), L2/L4 (`packages/live`), Q4, S2 (a room-level kept
order test), D1 (product copy), D2 (design question); P1 widened the lazy-load row; M2 joined the product row M3.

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
- **Out of scope:** F7 (F06i), A4b's move onto B2's flow, a reload during telebirr's hand-off.

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit, golden, i18n keys, prettier, static-export source | PASS | `pnpm check` on `d8ef897`'s tree: api 1,254, config 57, core-ts 164 (golden CSVs), i18n 19, live 222, telebirr 15, ui 498, miniapp 1,051, scripts 118 |
| static export build, size-limit, Playwright e2e, axe | PASS | `pnpm verify` on `d8ef897` (exit 0): Playwright 437 + 14 + 2 + 258 passed |
| flaky tests | none | no test passed only on retry |
| contract drift | WARN | `pnpm contract:sync --check`: 0.12.2 on drop-backend's unmerged `task/B12`, 503 wording only (gate B4: its own PR) |

Size-limit (first load, gzipped, budget 300 kB; vs F07b): `/drop/live` 279.45 (+5.26, `TopupSheet`), `/drop/wait`
271.45 (+0.10), `/drop` 273.36, `/` 265.60, `/claim` 265.51, `/drop/result` 265.90, `/settings` 263.80,
`/settings/fairness` 265.44, `/settings/limits` 264.50, `/settings/how` 258.26, `/welcome` 256.32, `/practice` 252.38,
`/settings/help` 252.40, `/wallet` 252.36 (≈ +0.04 elsewhere: the live client change).

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1. C9a's chips and button open the top-up sheet with the chosen amount; after a credited top-up the room shows the server's balance and the bid button is ready | MET | `room-topup.test.tsx` (button → B2 → PAID → re-sub → "Bid back"; chip; room cap), `room-state.test.ts` C9a (7), `client.test.ts` B2, `sim.test.ts` B3 — pass; screens `live-c9a-{topup,sheet,chip,done,back,full}` am/en |
| 2. No chips in phase 4: "Top-ups are paused in the final phase" | MET | `room-topup.test.tsx` (phase 4; phase 4 while B2 is open; A4), `room-state.test.ts` final phase, `topup-sheet.test.tsx` F06c (A1 ×2, M1, kept order, running) — pass; screens `live-c9a-final`, `live-c9a-sheet-final` am/en |
| 3. F7 | moved to F06i | gate B1; request 015 not raised |

## Screens

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| C9a | topup: status, spend, chips 50/100/200 (50 pressed), "Top up ETB 50 to bid", hint | `live-c9a-topup-am.png` | `live-c9a-topup-en.png` | yes (design-spec §5 bar order) |
| C9a | final phase: no chips, locked, paused line | `live-c9a-final-am.png` | `live-c9a-final-en.png` | yes (§8.6) |
| C9a | room under the shortfall: no chips, locked, "can't take a top-up" | `live-c9a-full-am.png` | `live-c9a-full-en.png` | yes (copy: backlog product row M3) |
| C9a → B2 | from the button, ETB 50 selected | `live-c9a-sheet-am.png` | `live-c9a-sheet-en.png` | yes |
| C9a → B2 | from the chip ETB 100 | `live-c9a-chip-am.png` | `live-c9a-chip-en.png` | yes |
| C9a → B2 | phase 4 starts while open: paused line, only "Not now" | `live-c9a-sheet-final-am.png` | `live-c9a-sheet-final-en.png` | yes |
| C9a → B4 | "ETB 50 added. Balance ETB 54" over the room (already "Bid back") | `live-c9a-done-am.png` | `live-c9a-done-en.png` | yes |
| C9a | back after Done: outbid, "Bid back · ETB 10", focus on it | `live-c9a-back-am.png` | `live-c9a-back-en.png` | yes |

`pnpm screens --grep live-c9a` equivalent (mock build + `playwright test --project=screens --grep live-c9a`): 16 passed.

## Review findings

One pass on `5e571be` (seven reviewers), then `design-match` on the screenshots of `d8ef897`. Verdicts: spec, quality,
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
| D1 | design-match (run after the fixes, on `d8ef897`'s screenshots: PASS) | MINOR | the `full` hint reuses B2's sentence `topup.full`, the bar's only hint ending in a full stop | follow-up: product copy (copy about money) |
| D2 | design-match | MINOR | B2 over the room hides the clock while the user tops up | follow-up: a designer question (should B2 from the room show time left?) |

Notes: live-clock asks whether two balances on screen for one round trip after PAID (the bar's old `you`, B4's new
balance) is acceptable — it is the server's word each time (rule 2) and B4 says the order's balance; a11y notes the
`full` line ("can't take a top-up") overstates a room between the shortfall and ETB 50 — the backlog's product row M3.

## Gaps

- **The build failures earlier in this session** were environmental: first the Mac ran out of ephemeral ports (~16k
  sockets in TIME_WAIT, so even Google Fonts and 127.0.0.1 failed), then a stale Turbopack build cache made every
  `next build` panic ("node process exited before we could connect to it"), its workers' retries refilling the port
  table. Moving `apps/miniapp/.next/cache/turbopack` aside (to `turbopack.stale-f06c`, git-ignored, 111 MB, safe to
  delete) fixed it.
- **Not simulated:** a page reload during telebirr's hand-off (F07b's kept-order path covers it); a real WebView hidden
  for 30 s during telebirr (the B2 race is tested in the client, not end to end).
- **Fixes not re-reviewed** (the user's standing rule): M1, A1, A4, M4, L1 and the strengthened tests, each proven by a
  test (Tests proven). `design-match` ran after them, on the screenshots of the fixed code.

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
- **Screens:** all 16 C9a screenshots (8 states × am/en) taken and opened; the bar stays pinned, Amharic readable.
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
