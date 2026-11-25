# F07b — report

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
