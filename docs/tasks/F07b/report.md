# F07b — report

## Review brief

- **B2–B4 + G4** (`features/topup/topup-sheet.tsx`, `use-topup-flow.ts`, `amounts.ts`): chips within
  `Wallet.topupRoomSantim` + whole-birr custom amount, the no-return note, "Pay ETB 100 with telebirr"; B4 only on a
  credited PAID (the order's amounts); G4 on FAILED/EXPIRED, Change amount → B2; Check again for a kept order.
  Built on `useTopup`/`runTopup` and the owner's one record (F04d), like A4b, without the join.
- **B1** (`features/wait/wait-screen.tsx`): the card's "Top up with telebirr" opens B2 with the need; PAID → `resync()`.
- **Shared top-up code** (`use-topup.ts`, `pending-topup.ts`; A4b uses it too): a 409 keeps the create's key (only a
  422 ends it, 0.12.1); the polls end on a 404 or once the order was released elsewhere (`released()`).
- **A4b** (`detail-screen.tsx`, `join-sheets.tsx`, `join-view.ts`): chips within the room, one amount for label and
  tap; BALANCE_CAP says what fits; no chip fits → no top-up offered.
- **Kit/copy/e2e:** four `AmountChips` wrap 2 × 2 (`@container`); `topup.*` + `wait.topup` (am drafts); 13 states.
- **Risk:** money (keys, release rules, amount shown = amount ordered) in code A4b shares; the B2 flow duplicates
  Detail's top-up/check logic (A4b's move onto it was not taken, gate Q4 d).
- **User's decisions (gate):** copy approved; card opens B2 with the need (Q1); G4 copy unchanged (Q3, F04e B3); Q4 a,
  b, c taken, d not.
- **Not done:** G4's copy, payableUntil/reopen (F04e part B), polling pause while hidden, app restart, A4b on B2's flow.

## Self-review

- Server is right: B4 and "added" only from a PAID order with `notCreditedReason: null`; the wallet is invalidated
  (`useTopup` onSettled), never patched; B1's card moves on the socket's re-sub answer. ✓
- Money: santim end to end; `formatEtb` at render, `noBreak` in wrapping text; typed birr → `wholeEtbToSantim`
  (integer `* 100`); presets from the design, bounds from the contract, the room from the API. ✓
- Clock: nothing new. ✓
- Idempotency: one key per tap from `begin()`; the same after no answer and after a 409; a new one after G4's retry;
  asserted on the requests sent. ✓
- New values: `topupRoomSantim` feeds chips, range, cap line (B2 and A4b); balance row = `Wallet.balanceSantim`; B4 =
  `order.amountSantim`/`balanceAfterSantim`. ✓
- Async tests: each waits for the answer it asserts (held polls, `findBy` after the server's change). ✓
- Static export: no new route, no server features (`check-static-export` OK). ✓
- Boundaries/privacy: no package boundary crossed (features import `limits/limit-input` inside the app); no phone. ✓
- Copy: every string in am and en; no banned words; "Or type an amount in ETB" became "Or type your own amount" (the
  i18n check forbids "ETB" in a message). ✓
- Screens: 13 states × am/en plus B1's card, looked at. ✓
- Docs: plan's Files and AC→tests updated with what was added while building. ✓

## Tests proven

| Test | What was broken to see it fail |
| --- | --- |
| `use-topup.test.ts` › "a create answered 409 BALANCE_CAP / FLAG_OFF / ON_BREAK / EXCLUDED / TOPUP_CLOSED_FINAL_PHASE keeps its key (R19)" | the code before the fix (`endsCreate` ended every coded answer but 401/403): 5 failures, `pending.opening()` was null |
| `use-topup.test.ts` › "a poll answered 404 ends the polling and keeps it" | the code before the fix: 60 polls, not 1 |
| `use-topup.test.ts` › "the polling ends once another screen released the order (F04e A6)" | the code before the fix: 60 polls, not 1 |
| `pending-topup.test.ts` › "released: only when storage says the order is gone — never when it can't say" | `released()` without the `record !== undefined` guard (a failed read counted as released) |
| `topup-sheet.test.tsx` › "still PENDING after the polls: Check again with no amount, never 'added'" (and "a cancelled sheet the server hasn't ended → B2") | `stepFor` reading PENDING as B4 |
| `topup-sheet.test.tsx` › "PAID but waiting for room (notCreditedReason): no 'added', the waiting line" | B4 for every PAID, without the `notCreditedReason`/`balanceAfterSantim` check |
| `topup-sheet.test.tsx` › "the server's FAILED → G4 …", "EXPIRED → G4 too", "one key per tap …" | FAILED/EXPIRED leading back to B2 instead of G4 |
| `topup-sheet.test.tsx` › "one key per tap: the same on a retry after no answer, a new one after G4's Try again" | `topups.abandon(key)` on every create error (a new key on the retry) |
| `topup-sheet.test.tsx` › "chips and the typed amount stay within the server's room (plan D4)" | chips filtered by the contract's maximum instead of the room |
| `topup-sheet.test.tsx` › "Change amount → B2 with the failed order's amount, also when it isn't the chip this opening chose" | `setChip(state.amountSantim)` removed from "Change amount" (the first G4 test stayed green against it: rewritten with a kept order of another amount) |
| `wait-room.test.tsx` › "Top up opens B2 with what is missing; the server's PAID asks the socket again and the card follows" | `onPaid={() => {}}` instead of `resync`: 1 sub, not 2, and the card kept ETB 75 |
| `topup-sheet.test.tsx` › "each opening reads the room again: it moved while the screen under it stayed open" | the refetch on opening removed |
| `join.test.tsx` › "F07b: A4b's chips stay within the server's room; the tap orders the amount the button shows" | the tap ordering `view.amountSantim` (ETB 200) instead of the button's amount; and, separately, chips not capped |
| `join.test.tsx` › "F07b: no chip fits the room: A4b offers no top-up and says so" | chips not capped by the room |
| `join.test.tsx` › "a refused top-up (BALANCE_CAP) says what fits in A4b …" | BALANCE_CAP read as "couldn't start" |
