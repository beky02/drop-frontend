# F06c — plan

**Gate (25 Nov 2026): approved.** B1 → F7 split into [F06i](../F06i/spec.md) (blocked on request 015); B2 and B3
taken; B4 no sync in this task.

## Understanding
A user in the live room who is short of the next bid fee (C9a) tops up without leaving the room: the bar's quick
top-up chips and its button open F07b's top-up sheet (B2–B4, G4) with the amount they chose, telebirr's own sheet pays
it, and the room under the sheet stays mounted. Only the server's PAID moves anything: the room then asks the socket
again for the user's state (a top-up has no live event), and the bid button turns back to "Bid · ETB …" from that
answer. In the final phase nothing is offered: no chips, a locked button and "Top-ups are paused in the final phase"
(design-spec §8.6, PRD §7.2). F7, the reality check, needs a server field that no contract has (request 015, still
`proposed`, never raised; drop-backend's contract 0.12.2 has nothing for it).

## Doc conflicts and decisions
- **B1 — F7 can't be built (AC 3).** Contract 0.12.1 here and 0.12.2 in drop-backend have no reality-check field;
  request [015](../../contract-requests/015-reality-check-flag.md) is `proposed` and wasn't raised. The spec says
  "build when it lands". **Asked at the gate**: split F7 into its own blocked task (F06i, like F14) so F06c can finish
  with AC 1–2.
- **B2 — the socket's re-sub after PAID can be lost** (BACKLOG, F07b review L2): `LiveClient.resync()` does nothing
  while a `sub` awaits its answer. In the room that is most likely right after telebirr: a WebView hidden for 30 s
  closes the socket, so the return reconnects (a `sub` in flight) while the top-up's poll answers PAID. Then the room
  keeps C9a's old balance under B4's new one. **Asked at the gate**: fix it here in `packages/live` (remember the ask,
  send `sub` again once the awaited answer is in).
- **B3 — the `pnpm dev` demo drop** (F06h's sim) builds `you` from the browser mock's wallet but refreshes its reply
  only when it pushes a bid, so a top-up in the demo leaves the room on the old balance. **Asked at the gate**: the sim
  pushes a fresh `you` when the mock's balance changes (a demo liberty; the tests prove the real path, the re-sub).
- **B4 — contract drift**: drop-backend's working copy is 0.12.2 on its unmerged `task/B12` (503 wording only, nothing
  F06c reads). **Asked at the gate**: no sync in this task.
- §8.6 applies: no top-ups in the final phase (the bar and, new, the sheet while it is open, below). §8.7 applies:
  every bid paid, so a short user tops up here.
- **D1 — chips and button both open the sheet** (AC 1: "C9a's chips and button open the top-up sheet with the chosen
  amount"; F06 plan: "chips → the top-up sheet"). A chip tap opens B2 with that chip selected; the button opens it with
  its own amount. The chip matching the button's amount shows pressed, so the bar names one amount.
- **D2 — which chips:** A4b's quick set, 50 / 100 / 200 (`A4B_PRESETS_SANTIM`, the set the button's "rounded up to a
  preset" already uses), one row at 360 px; B2 keeps its four. Labelled "Quick top-up with telebirr" (`live.quickTopup`,
  in the design copy, unused until now).
- **D3 — the amount** (spec: "the shortfall rounded up to a preset, at most what the wallet allows"): shortfall =
  `you.nextFeeSantim − you.balanceSantim`; chips = the presets within `topupLimit(wallet.topupRoomSantim)`; the button's
  amount = `chipFor(shortfall, chips)`. Before `/wallet` answers: the presets, and the server's 409 guards (as B2, F07b
  M1). A room under the shortfall, or under the smallest chip: no chips, the button locked "Top up to bid" and "Your
  balance can't take a top-up right now." (`topup.full`), as A4b does (F07b M2; the product row M3 in the backlog covers
  both screens).
- **D4 — after PAID:** `onPaid` = `useLiveResync(dropId)` (as B1, F07b D7); the flow already invalidates `/wallet`. The
  sheet stays on B4 ("ETB 50 added. Balance ETB 54", the order's amounts) until "Done"; focus then goes to the bar's
  one `BidButton` (`returnFocus`), whatever its state became.
- **D5 — the sheet in the final phase:** `TopupSheet` gets `finalPhase`: while nothing runs and no order waits, it offers
  nothing and says "Top-ups are paused in the final phase" (the same look as the server's `TOPUP_CLOSED_FINAL_PHASE`
  refusal, F07b D3). A kept order can still be checked ("Check again" isn't a top-up); a running one finishes.
- **D6 — the sheet is always mounted** for a signed-in user in the room, not only in C9a: B4 must survive the room
  leaving C9a when the new balance lands, and a running top-up must still show if the sheet opens again.
- Assumption: the room isn't reloaded by telebirr's hand-off (the bridge returns to the same page). A reload is the
  kept-order path F07b built (the sheet's "Check again"); not tested here.

## Design
- **Contract:** no new operation. Reads `GET /wallet` (`topupRoomSantim`, already read by `useRoomUser`); the top-up
  (`POST /wallet/topups`, `GET /wallet/topups/{orderId}`) is F07b's flow unchanged. WS: `you`
  (`balanceSantim`, `nextFeeSantim`, `nextBidNumber`) after the re-`sub`.
- **`room-state.ts`** (pure): `RoomInput.topupRoomSantim: number | null`. C9a's button becomes
  `{ state: "topup"; amountSantim; chipsSantim }`, `{ state: "topup"; paused: true }` (phase 4, hint
  `finalTopupPaused`) or `{ state: "topup"; full: true }` (hint `topupFull`). Limits still come before the top-up.
- **`live-room-screen.tsx` › `RoomBar`:** reads `walletQuery` (shared cache); renders the chips (`AmountChips`, value =
  the button's amount) between the spend bar and the button when there are any; `topupFor` state opened by a chip or
  the button; `<TopupSheet open neededSantim={topupFor} signedIn onPaid={resync} finalPhase returnFocus deps />`.
  `LiveRoomDeps.topup` (tests: the bridge, the kept-order store, the poll timing), as `WaitDeps.topup`.
- **`TopupSheet`:** `finalPhase?: boolean` (D5).
- **Idempotency:** unchanged — the top-up's key is made by F07b's flow at the sheet's Pay tap and reused on its retry;
  opening the sheet makes none. A room test asserts one key on `POST /wallet/topups`.
- **ETB shown:** the status line's balance and fee (`you`), the chips and the button's amount (presets within
  `topupRoomSantim`), B2–B4's amounts (the sheet, the order). All `formatEtb` at render; no literal fee.
- **Live fields read:** `you.balanceSantim`, `nextFeeSantim`, `phase.index` / `phases.length` (final phase); the
  re-`sub`'s snapshot + `you` after PAID.
- **Errors:** the sheet's own (F07b: BALANCE_CAP, TOPUP_CLOSED_FINAL_PHASE, network → its notes; FAILED/EXPIRED → G4).
- **i18n:** none new (`live.quickTopup`, `live.topupAmountBtn`, `live.topupBtn`, `live.hintTopup`,
  `live.finalTopupPaused`, `topup.full` exist in am and en).
- **B2 (taken):** `packages/live/src/client.ts` `resync()` while `awaiting` sets `channel.resyncAgain`; the awaited
  answer's snapshot (where `awaiting` clears) sends `sub` once more; any `sub` sent after the ask clears it. This
  changes F07a's "one more sub on the open socket" test, which asserted the old rule (a second ask while the first
  waits sends nothing): it now asks once and checks nothing more goes out after the answer; the second ask is the new
  B2 test (added while implementing).
- **B3 (taken):** `lib/live-demo/sim.ts` `watch()` sends the user's `you` (and the reply) when
  `db.wallet.balanceSantim` differs from the last one sent.

## Screens and states
| Frame | Route or sheet | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| C9a | /drop/live | top up: status, chips 50/100/200 (50 pressed), "Top up ETB 50 to bid" | `you` balance 400, fee 1000 | `live-c9a-topup-{am,en}` |
| C9a | /drop/live | final phase: no chips, locked, paused line | the same in phase 4 | `live-c9a-final` |
| C9a | /drop/live | room under the shortfall: no chips, locked, "can't take a top-up" | mock wallet room ETB 5 | `live-c9a-full` |
| C9a → B2 | sheet over the room | from the button, ETB 50 selected | tap the button | `live-c9a-sheet` |
| C9a → B2 | sheet over the room | from the chip ETB 100 | tap the chip | `live-c9a-chip` |
| C9a → B2 | sheet over the room | phase 4 starts while open: no offer, paused line | open, push `phase` 4 | `live-c9a-sheet-final` |
| C9a → B4 | sheet over the room | PAID: "ETB 50 added. Balance ETB 54" | Pay (mock bridge) | `live-c9a-done` |
| C9a | /drop/live | back: the server's new balance, "Bid back · ETB 10" ready (Meron_19 leads) | Done, re-sub reply balance 5400 | `live-c9a-back` |

## Files
- `apps/miniapp/src/features/live/room-state.ts` — chips and amount within the wallet's room; the `full` state.
- `apps/miniapp/src/features/live/room-state.test.ts` — the amounts, the room cap, phase 4.
- `apps/miniapp/src/features/live/live-room-screen.tsx` — the chips, the sheet, resync on PAID, focus, `topup` deps.
- `apps/miniapp/src/features/live/room-topup.test.tsx` — new: C9a → B2 → PAID → back, chips, phase 4 (app wiring).
- `apps/miniapp/src/features/topup/topup-sheet.tsx` — `finalPhase`.
- `apps/miniapp/src/features/topup/topup-sheet.test.tsx` — `finalPhase` tests.
- `e2e/live-room.ts` — the new C9a states (screens and axe loop over `LIVE_STATES`).
- `packages/ui/src/states/States.tsx`, `States.test.tsx`, `States.stories.tsx`, `packages/ui/src/stories.test.tsx` —
  added at review (money M1): G4's `onRetry` optional, so the final phase shows G4 without a priced retry.
- `packages/live/src/client.ts`, `packages/live/src/client.test.ts` — B2: a re-sub asked while one awaits is sent after its answer.
- `apps/miniapp/src/lib/live-demo/sim.ts`, `sim.test.ts` — B3: the user's `you` when the mock's balance changes.
- `docs/tasks/F06c/{spec,plan,report}.md`, `docs/tasks/README.md`, `docs/tasks/BACKLOG.md`; `docs/tasks/F06i/spec.md`
  (B1's split); `docs/contract-requests/015-reality-check-flag.md` (requested by F06i).

## Acceptance criteria → tests
| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `room-topup.test.tsx` › "C9a's button opens B2 with ETB 50; the server's PAID asks the socket again; the room shows its balance and Bid back is ready" | real wiring: fake live + mock API + mock bridge; asserts the pressed chip, one key on the create, `fake.subs` 1 → 2, B4's line, the button "Bid back · ETB 10" only after the re-sub's `you`, focus on it after Done |
| 1 | `room-topup.test.tsx` › "a chip opens B2 with that amount" | ETB 100 chip → B2's ETB 100 pressed, "Pay ETB 100 with telebirr" |
| 1 | the first `room-topup.test.tsx` test, before PAID (renamed while implementing: no test of its own) | the order's polls held after telebirr's pay: the bar still C9a, no re-sub, no B4. A kept PENDING order at room level isn't tested (the sheet's own tests cover "Check again") |
| 1 | `room-state.test.ts` › "C9a: the shortfall rounded up to a preset within the wallet's room; none under the shortfall" | amounts from `you` and `topupRoomSantim`, no literal |
| 1 | screens `live-c9a-topup`, `-sheet`, `-chip`, `-done`, `-back`, `-full` | am + en |
| 2 | `room-state.test.ts` › "phase 4: locked, no chips, the paused line" | the pure state |
| 2 | `room-topup.test.tsx` › "phase 4: no chips, the button opens nothing" | DOM: no chip group, tap → no dialog |
| 2 | `topup-sheet.test.tsx` › "finalPhase: nothing offered, the paused line; a kept order can still be checked" | D5 |
| 2 | screens `live-c9a-final`, `live-c9a-sheet-final` | am + en |
| 3 | moved to F06i (gate B1) | — |
| B2 | `client.test.ts` › "resync while a sub awaits sends sub again after its answer" | gate: taken |
| B3 | `sim.test.ts` › "a top-up in the mock sends the user's you with the new balance" | gate: taken |

## Risks
- **Money:** the room never shows a balance or "ready" before the server: the bar reads only `you`/REST; B4 only on
  PAID with `balanceAfterSantim`. The key is F07b's, at the Pay tap. Chips capped at the server's room. Tested above.
- **Live/clock:** phase 4 from `live.phase` (server events); the re-sub is the contract's documented way to get `you`
  after a top-up; B2 closes its gap. No timers added.
- **Privacy/security:** no phone numbers, no new storage (F07b's kept-order record is reused).
- **Accessibility:** chips are a named group with 48 px targets; focus returns to the bar's button after the sheet;
  the sheet's status line already announces the paused line.
- **Bundle:** `/drop/live` gains `TopupSheet` (≈ +5–6 kB gz, as `/drop/wait` did: 274 → ~280 of 300 kB). Lazy-loading
  both rooms' sheet stays the backlog's perf row.

## Out of scope
F7 (request 015), A4b's move onto B2's flow, F04e's copy and part B, a page reload during telebirr's hand-off, the
`notCreditedReason` request, the lazy-loaded sheet, the contract sync.

## Sub-tasks
Not split for size (~400–600 changed lines). F7 left as F06i (gate B1).
