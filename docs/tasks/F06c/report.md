# F06c — report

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
