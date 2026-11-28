# F29 — plan (draft: waiting for the owner's answers)

Status: **in progress, not planned.** The lead's scope (28 Nov 2026) says READY TO PLAN: no. These answers come first;
the plan follows them. Size: L, ~5–6 h, past the ~4 h line, so a split is proposed.

## Open questions (asked through the PM, 28 Nov)
1. **A `postponed` before B25** (money). On contract 0.13.14 `ws:postponed.startAt` and `postponedFromStartAt` are unbuilt;
   until B25 a `postponed` means the funding gate failed: the drop won't start and every entry fee is refunded. The
   approved `waitingRoom.moved` says the entry carries over, which is false there. Proposal: show `moved` only when the
   message carries the new `startAt` (B25); otherwise the waiting room re-reads and goes to the result.
2. **POSTPONED results** (money), still produced until B25; the spec removes the variant and money-copy removes
   `result.postponedTitle/Body`. Proposal: the cancelled-style view with the existing `result.refunded` ("{amount} is back
   in your balance"), no reason sentence.
3. **The FORFEITED line** (won and lost views; new copy, BACKLOG §2's 0.12.0 decision): approve an en + am draft, or ship
   without the line until approved.
4. **The result's paused line** (Pending view; new copy): proposal: reuse the existing `live.pausedStatus`.
5. **SMS reminder off**: proposal: leave the item out (only `waitingRoom.c.4`, approved, when on). No new copy.
6. **`money.demoLow`** ("Your demo balance is used up") only when the balance covers no bid (N = 0); for 0 < N < M the
   amber `waitingRoom.c.1` alone.
7. **"Your result" without the last bid's time** (`MyDropState.bids` is B23b, unbuilt): proposal: the existing
   `resultStates.lostSummary`.
8. **Share before F31**: proposal: Copy link only; the Share button comes with F31's sheet.
9. **The split** (the PM's board): F29a Result (G4) first, ~3 h (ACs 6–9 and 10's result half; it unblocks F31), then
   F29b Waiting room (C5), ~2.5 h (ACs 1–5 and 10's wait half; it takes or follows F25b's wait-room e2e row).

## Decided without asking (from the contract and the code)
- The Won view's link: AWARDED → "Claim my prize"; FULFILLED or FORFEITED → the claim status (V1's rule; `Me.pendingClaim`
  is B22, unbuilt).
- AC 8 loses its "`order` unbuilt" branch: the bid log's `order=desc` is built on 0.13.14. Only the winning beat shows
  when the log read fails or returns fewer rows.
- `lane: A` (the PM moved it); `owns` gains `e2e/live-backend.smoke.ts` (the smoke steps) and the result and wait
  fixtures the states need (`packages/api/src/mocks/areas/drops/**`: F25b's, not in flight).
- `wait-screen.tsx` onto `useDropId()`: the rebuild does it (V1 lacks its resolving and error states).
