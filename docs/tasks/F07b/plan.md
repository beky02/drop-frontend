# F07b — plan

Branch `task/F07b-topup-sheet`, from main `bce7cca`. Contract copy 0.12.1 (drop-backend's unmerged `task/B09l`
rewords the join's 503 after it: not about top-ups, so no sync first; re-sync when B09l merges).

**Plan gate (25 Nov 2026), the user's answers:** plan approved with the drafted copy · Q1 the card's Top up opens
B2 with the amount preset · Q3 B2's G4 is A4b's, unchanged (F04e B3 keeps the copy) · Q4 take (a) 409/502/503 keep
the key, (b) polls stop on 404/release and (c) A4b's chips capped with BALANCE_CAP's message; not (d), A4b's move
onto B2's flow (its own task).

## Understanding

A user who has joined a drop and waits on B1 sees that their balance doesn't cover every bid. One tap on the readiness
card opens B2, a top-up sheet: amount chips 50 / 100 / 200 / 500 (only those the balance can still take) and a custom
amount, a note that a top-up can't be returned to telebirr, and a priced button "Pay ETB 100 with telebirr". The tap
creates the order with its own idempotency key (written down first, F04d), hands its payload to telebirr's own sheet
(B3), then polls the server. Only the server's PAID shows B4 ("ETB 100 added. Balance ETB 185") and moves the card;
FAILED or EXPIRED shows G4, whose "Change amount" goes back to B2. Closing B4 returns to B1 with the server's balance.
The sheet is the one F06c (C9a) and F10c (F1) will open later; A4b keeps its own inline top-up (F04b/F04d).

## Doc conflicts and decisions

**To decide at the gate (asked):**
- **Q1 — what the card's tap does.** PRD §B1: "One tap opens the telebirr payment sheet for that amount and returns
  straight to the Waiting room." design-spec §4 B2–B4: a sheet with chips + custom, then "Pay with telebirr". The
  contract (`POST /wallet/topups`): "A top-up can't be returned to telebirr: say so before the sheet opens".
  *Recommended:* the card's **Top up** opens B2 with the amount the card asks for preselected (the smallest preset that
  covers `neededSantim`, within the room), so the note is read before telebirr's sheet and the amount can change. One
  tap more than the PRD.
- **Q2 — copy about money (CLAUDE.md: never invented).** New strings, drafted below (en; am drafted alongside, for
  the native review before pilot). The PAID-but-waiting line and the cap lines are new product copy.
- **Q3 — G4's "You weren't charged."** Contract 0.12.1 (`TopupOrder.status`): "FAILED or EXPIRED doesn't prove that
  no money was taken". F04e B3 owns that copy (the product owner's). *Recommended:* B2's G4 is the same G4 as A4b's,
  unchanged, and B3 stays F04e's (real top-ups wait for F04e part B anyway). Alternative: new G4 copy now (am + en).
- **Q4 — which backlog rows to take** (answered: a, b, c) (each with its cost; the rest stay in the backlog):
  - **(a) A 409, 502 or 503 on a create keeps its key** (0.12.1: "the key is bound to its order and amount from the
    first attempt that records an order, even if that attempt then answers 409, 5xx"; backlog "A 409 on a top-up
    shouldn't always drop its key"). `endsCreate` in `use-topup.ts`: only a 422 ends a create (a 429, 401, 403, 5xx
    and no answer keep it, as before). A4b gets it too. ~20 min. *Recommended.*
  - **(b) F04e A6: the polls end on a 404 or once the order was released elsewhere** (today a 404 is asked every
    second for a minute). ~20 min. *Recommended.*
  - **(c) A4b: chips capped at `topupRoomSantim`, and BALANCE_CAP's message instead of "We couldn't start the
    top-up"** (backlog F04b C4). ~45 min, touches `join-sheets.tsx`/`detail-screen.tsx`. Optional.
  - **(d) Extract `useTopupButton()` / `useJoinFlow` from `DropDetail` and move A4b onto B2's flow** (F04b Q9, F04e
    A12). 2–3 h, the riskiest code in the app (1,400 lines of kept-order tests). *Recommended: not now* — B2's flow is
    written as `features/topup/use-topup-flow.ts` so A4b can move onto it in its own task.

**Settled by the spec's notes (implemented, not asked):**
- **D1 — G4 only on the server's word.** F07 AC 2 says "bridge cancel/failure → G4"; F07's notes (F03c money M1, F04b
  G3) say G4 only when the server reports FAILED (or EXPIRED), never on a timeout or while PENDING. So: FAILED or
  EXPIRED → G4. A cancelled sheet whose one poll says PENDING releases the order (F04b G3) → back to B2 with the priced
  button. Still PENDING after the polls → B2 reads "Check again" with `join.topupPending`.
- **D2 — one record per owner (F04d).** B2 reads `pendingTopups.of(userId)`: an order kept (from A4b, a reload, an
  earlier B2) → the button reads **Check again** with no amount, and only checks (`checkTopup`): PAID → B4, FAILED /
  EXPIRED → G4, 404 → released → priced button, anything else keeps it. A create is written down (`begin`) before it
  is sent; not saved → nothing sent, `join.topupError`. The amount and label come from the record or the running
  create, never from component state; the chips are locked (`disabled`) while one runs.
- **D3 — keys.** `begin(amount)` creates the key at the tap; the same amount after no answer is the same key (R19);
  another amount or G4's Try again (after FAILED/EXPIRED released it) is a new key. Asserted on `mock.log`.
- **D4 — the room.** Chips are the presets at or under `min(Wallet.topupRoomSantim, 100000)`; the custom amount is
  whole birr (`wholeEtbToSantim`, F10a), from ETB 1 to that room. Room under ETB 1 (100 santim, the contract's minimum)
  → no chips, no input, the "full" line and no priced button. Never computed from cap − balance (contract).
- **D5 — 409s on create.** BALANCE_CAP → the wallet is read again (its room moved) and B2 says how much fits;
  TOPUP_CLOSED_FINAL_PHASE → `live.finalTopupPaused`; FLAG_OFF, ON_BREAK, EXCLUDED and anything else →
  `join.topupError`. (G6 for a break on B1 is not in this task: no frame for it in a sheet.)
- **D6 — B4's numbers.** B4 only for `PAID` with `notCreditedReason: null` and `balanceAfterSantim` set: "{amount}
  added. Balance {balance}" from the order (the server's). PAID with `notCreditedReason` → B2 shows the paid-waiting
  line (Q2), no "added". The wallet is invalidated on settle (`useTopup`), never patched.
- **D7 — the return to B1.** B2 is a sheet over B1, so the return is closing it. After PAID the waiting room also asks
  the socket again (`useLiveResync`), because the card prefers `you`'s balance and there is no live event for a top-up
  (contract: "send `sub` again in a live drop to refresh `you`").
- **D8 — 1.3× font.** The four chips sit in a two-column grid at 360 px when they don't fit on one row (F03a note D5):
  `flex-wrap`, checked by a screenshot at 130 % root font size.
- Assumptions: the sheet is for signed-in users only (B1's card only shows then); the readiness card's button reads
  "Top up with telebirr" (`wait.topup`, no amount: it opens a sheet, it doesn't charge); no polling pause while
  hidden (follow-up); no app-restart recovery (needs a list of open orders the contract doesn't have).

## Design

- **Contract → client.** `POST /wallet/topups` and `GET /wallet/topups/{orderId}` through the existing `runTopup` /
  `checkTopup` (`features/topup/use-topup.ts`), `GET /wallet` through `walletQuery` (`queryKeys.wallet`). No new
  operation, no MSW handler change: the mock already answers BALANCE_CAP against the room, the 409 scenarios and the
  outcomes (`db.topupOutcome`, `db.topupPendingPolls`).
- **`features/topup/amounts.ts`** — `TOPUP_PRESETS_SANTIM` [5000, 10000, 20000, 50000], `TOPUP_MIN_SANTIM` 100,
  `TOPUP_MAX_SANTIM` 100000, `topupRoom(wallet)` = min(room, max), `chipsFor(room)`, `presetFor(needed, room)`.
- **`features/topup/use-topup-flow.ts`** — the B2 flow without a join: the owner's record (`useSyncExternalStore`), the
  running create (`topup.isSending`), `start(amount)` (owner + wallet read → `begin` → `topup.mutate` with `acting`,
  `onScreen`, `until`), `check(order)`; answers → `step: "pick" | "done" | "failed"` and `note`. Modelled on
  `DropDetail`'s `topUpAndJoin`/`checkAgain`, minus the join.
- **`features/topup/topup-sheet.tsx`** — `TopupSheet`: one `Sheet` with `step` (`pick` → `done`), B2's balance row,
  `AmountChips` (wrapping), the custom input (label, range hint, `aria-invalid`), the note, the status line
  (`role="status"`), primary priced / Check again / busy, secondary Not now; B4 (title, "added" line, Done). G4 is
  `<States state="paymentFailed" open>` beside it (as Detail), `onChangeAmount` → `pick` with that amount.
- **B1** (`features/wait/wait-screen.tsx`) — the readiness card gets **Top up with telebirr** when `neededSantim > 0`
  (a room under ETB 1 is said in the sheet: the card's `you` doesn't carry the room); it opens `TopupSheet` with the
  need, whose first chip is `chipFor(need, chips)`; after PAID → `resync()`. Each opening reads `/wallet` again (the
  room moves while B1 stays open).
- **Query keys:** `queryKeys.wallet` (read, invalidated on settle and after a BALANCE_CAP). **Error codes** → D5.
- **ETB amounts shown:** chips (presets), custom (typed, whole birr → santim), the button (the chosen or running
  amount), balance row (`Wallet.balanceSantim`), B4 (`order.amountSantim`, `order.balanceAfterSantim`), the cap line
  (`topupRoom`), G4 (the order's amount). All `formatEtb` at render, `noBreak` in wrapping text.
- **i18n keys (en drafts; am alongside):** `topup.title` "Top up with telebirr" · `topup.balance` "Your balance" ·
  `topup.pick` "Choose an amount" · `topup.custom` "Or type an amount in ETB" · `topup.range` "{min} to {max}" ·
  `topup.invalid` "Type a whole amount from {min} to {max}." · `topup.note` "Top-ups stay in your DROP balance for
  entry fees and bids. They can't be returned to telebirr." · `topup.pay` "Pay {amount} with telebirr" ·
  `topup.waiting` "Finish in telebirr. We'll check your payment when you're back."
  · `topup.doneTitle` "Top-up done" · `topup.added` "{amount} added. Balance {balance}" · `topup.done` "Done" ·
  `topup.cap` "Your balance can take {amount} more right now. Choose a smaller amount." · `topup.full` "Your balance
  can't take a top-up right now." · `topup.paidWaiting` "telebirr confirmed {amount}. Your balance is full, so it will
  be added as soon as there's room." · `wait.topup` (the card's button) "Top up with telebirr". Reused:
  `join.topupPending`, `join.topupError`, `join.topupCheck`, `live.finalTopupPaused`, `common.notNow`,
  `common.busy`, G4's `states.*`.

## Screens and states

| Frame | Surface | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| B1 | `/drop/wait` | card with Top up | `openWait`, `you` ETB 75 of ETB 160 | `wait-ready-some-{am,en}` (updated) |
| B2 | sheet on B1 | pick, need preselected | tap Top up | `topup-pick-{am,en}` |
| B2 | sheet | custom amount typed | type 150 | `topup-custom-{am,en}` |
| B2 | sheet | custom above the room | `waitingTopupSantim` 67500 (room ETB 250), type 300 | `topup-custom-over-{am,en}` |
| B2 | sheet | chips capped by the room | `waitingTopupSantim` 67500 → room ETB 250 | `topup-capped-{am,en}` |
| B2 | sheet | full (room < ETB 1) | `waitingTopupSantim` 92500 (B1's card only shows when short) | `topup-full-{am,en}` |
| B2/B3 | sheet | busy, telebirr open | `__dropTelebirr.pay` never answers | `topup-busy-{am,en}` |
| B2 | sheet | kept order: Check again + pending line | `db.topupPendingPolls` 99 → polls end PENDING | `topup-pending-{am,en}` |
| B2 | sheet | BALANCE_CAP refused | the room shrinks to ETB 85 in the same step as the tap | `topup-cap-{am,en}` |
| B2 | sheet | final phase refused | `topup:TOPUP_CLOSED_FINAL_PHASE` | `topup-final-{am,en}` |
| B2 | sheet | couldn't start | `topup:NETWORK` | `topup-error-{am,en}` |
| B2 | sheet | 1.3× font, chips wrap | root font-size 130 % | `topup-large-font-{am,en}` |
| B4 | sheet | done | outcome PAID | `topup-done-{am,en}` |
| A4b | sheet on `/drop` | couldn't start / BALANCE_CAP / no top-up | FLAG_OFF / BALANCE_CAP / `waitingTopupSantim` 99000 | `join-low-{error,cap,full}-{am,en}` |
| G4 | sheet | payment failed | outcome FAILED | `topup-failed-{am,en}` |

(PAID-but-waiting has no mock path — the mock never sets `notCreditedReason` — so it is a unit test, no screenshot.)

## Files

- `apps/miniapp/src/features/topup/amounts.ts` (+ `.test.ts`) — presets, room, preset for a need.
- `apps/miniapp/src/features/topup/use-topup-flow.ts` — B2's flow on `useTopup` + the owner's record.
- `apps/miniapp/src/features/topup/topup-sheet.tsx` (+ `topup-sheet.test.tsx`) — B2, B4, G4.
- `apps/miniapp/src/features/topup/use-topup.ts` (+ `use-topup.test.ts`) — Q4 (a) `endsCreate`, (b) the polls' end.
- `apps/miniapp/src/features/join/join-sheets.tsx`, `join-view.ts`, `features/drop/detail-screen.tsx` (+ `join.test.tsx`) — Q4 (c):
  A4b's chips within the room (one amount for the label and the tap), BALANCE_CAP's line.
- `apps/miniapp/src/features/wait/wait-screen.tsx` (+ `wait-room.test.tsx`) — the card's button, the sheet, resync.
- `packages/i18n/src/messages/en.json`, `am.json` — `topup.*`, `wait.topup`.
- `e2e/topup.ts` (new), `e2e/screens.spec.ts`, `e2e/a11y.spec.ts` — the states above.
- `apps/miniapp/src/features/limits/limit-input.ts` — unchanged; `wholeEtbToSantim` imported from it.
- `apps/miniapp/src/features/topup/pending-topup.ts` (+ test) — *added while building:* `released(orderId)`, so a
  failed storage read never ends the polls (Q4 b).
- `packages/ui/src/chip/Chip.tsx` (+ test) — *added:* four chips sit 2 × 2 when the row lacks 18 rem (D8).
- `apps/miniapp/src/features/topup/kept-order.test.tsx` — *added:* its hand-made `/wallet` answers get 0.8.0's
  required `topupRoomSantim`/`waitingTopupSantim`; A3's "couldn't start" uses FLAG_OFF (BALANCE_CAP has its own line).
- `e2e/wait-room.ts` — *added:* `openWait({ waitingTopupSantim })`, to shrink the room for the screens.
- `e2e/detail.ts` — *added:* A4b's `low-error` reaches "couldn't start" through FLAG_OFF; new `low-cap`, `low-full`.
- *Review fixes (`729cd48`):* `packages/ui/src/sheet/Sheet.tsx` (+ test) `primary.disabled`; `packages/i18n/README.md`
  (the copywriter list).
- `docs/tasks/F07b/*`, `docs/tasks/README.md`, `docs/tasks/BACKLOG.md` — status, report, follow-ups.

## Acceptance criteria → tests

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 | `topup-sheet.test.tsx` › "B4 and the balance only after the server's PAID" | polls held PENDING: busy, no "added", the screen's `/wallet` balance still ETB 85, `onPaid` not called; release PAID → B4 "ETB 100 added. Balance ETB 185"; B1's card moves only through `onPaid` → re-sub (`wait-room.test.tsx`) |
| 1 | `topup-sheet.test.tsx` › "PENDING after the polls: Check again, never added" | outcome stays PENDING → no B4, "Check again", the order kept |
| 1 | `topup-sheet.test.tsx` › "PAID but waiting for room: no 'added'" | `notCreditedReason: BALANCE_CAP` → the waiting line, no B4 |
| 1 | `topup-sheet.test.tsx` › "one key per tap: the same on a retry, a new one after G4" | `mock.log` Idempotency-Key equality / inequality |
| 2 | `topup-sheet.test.tsx` › "FAILED → G4; Change amount → B2 with that amount" | G4 shows ETB 100; Change amount → B2, ETB 100 pressed |
| 2 | `topup-sheet.test.tsx` › "a cancelled sheet the server hasn't ended → B2, no G4" | cancel + PENDING poll → priced button, order released |
| scope | `topup-sheet.test.tsx` › "chips and custom within the room", "BALANCE_CAP says what fits", "final phase", "a kept order only checks" | room filters, refusal notes, no create on Check again |
| scope | `wait-room.test.tsx` › "the card's Top up opens B2 with the need preselected; PAID asks the socket again" | button → sheet, ETB 100 pressed; resync sent after PAID |
| scope | `amounts.test.ts` | presets, room, preset for a need |
| Q4 a | `use-topup.test.ts` › "a 409, 502 or 503 keeps the create's key; a 422 ends it" | the next tap's key equals the first |
| Q4 b | `use-topup.test.ts` › "the polls end on a 404, and once another screen released the order" | poll count in `mock.log` |
| Q4 c | `join.test.tsx` › "A4b's chips stay within the room; the tap orders the amount shown", "BALANCE_CAP says what fits" | chips, body of the create, the line |
| all | screens above, am + en | `pnpm screens --grep "topup|wait-ready-some"` |

## Risks

- **Money:** a second payable order → only through `begin()`/`open()` (F04d), tested with a kept order. Balance shown
  before PAID → the B4 and card tests. Amounts → `formatEtb` at render, `wholeEtbToSantim` (integer, `* 100`), no
  floats. Copy about money → the user's approval at this gate.
- **Live/clock:** none new; the resync is F07a's `useLiveResync`.
- **Privacy/security:** no phone numbers; the payload goes to the bridge as it came, never stored; the record keeps
  ids and amounts only (F04d); hand-over → `acting` and `onScreen` as A4b.
- **Accessibility:** one Sheet with steps (focus to each title), the custom input labelled with its range and error,
  chips ≥ 48 px, status lines `role="status"`, busy `aria-busy`.
- **Bundle:** B1 route grows by the sheet (~3–4 kB gz); recorded against the 300 kB budget.

## Out of scope

A4b's move onto the flow (Q4 d, not taken); the wallet F1 (F10c) and C9a
(F06c), which reuse the sheet; pausing polls while hidden; app restart / second WebView; reopening a pending order's
sheet with its key and `payableUntil` (F04e B4); G4's copy (F04e B3); F04e A3; "Leave drop".

## Sub-tasks

None: about 1,200–1,500 changed lines with tests, one area (the top-up sheet and its B1 entry).
