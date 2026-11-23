# F06f — Live-room polish — report

## Tests proven
Each new test was seen red, then green. L2, C1 and the header are bugs on main: their tests fail on main's code
(`bd0a238`) for the reason they guard. SEC1 guards F06b's behaviour (plan G1): each guard was removed once in
`use-bid.ts`, the tests run, and the file restored.

| test | what was broken | result |
| --- | --- | --- |
| bid › "L2: close 4409 while a bid is in flight: its answer first, then the generic error" | main's gate (no hold before `stopped`) | red: "Something went wrong" replaced the room at once |
| bid › "L2: the socket's NOT_FOUND while a bid is in flight: its answer first, then not found" | main's gate | red: "This drop isn't available" at once |
| bid › "SEC1: a hand-over to someone else mid-bid: their room isn't locked, and the answer isn't theirs" | owner filter matching any owner (`variables.owner !== null`) | red |
| bid › "SEC1: a hand-over to someone else mid-bid…" | `haptic("placed")` without `as.current()` | red (`vibrate` called) |
| bid › "SEC1: the resend never goes out for the next identity" | `...as.middleware` removed from the bid's request | red: 2 bid requests, the second with the next identity's token |
| bid › "SEC1: the resend never goes out…" | owner filter matching any owner | red |
| bid › "SEC1: a hand-over back to the same person keeps the lock and the answer" | owner filter dropped (identity only) | red: the bar not `sending` |
| bid › "C1 closes when the free bid it named stops being free under it (F06d M2/L3)" | main's `sheetFits` | red: "Got it, bid ETB 2" on the open C1 |
| bid › "a double tap on the bar's first bid doesn't confirm the C1 it opened (F06d)" | main's `onBid`/`onConfirm` (no hush) | red: 1 bid sent by the second tap |
| live-room › "C8: the ended room's header says Ended, without the phase badge (F06b D4)" | main's header | red: "Live · 1,284 joined" |
| live-room › "Amharic: the ended header is translated" | main's header | red: "ቀጥታ · 1,284 ተቀላቅለዋል" |

Changed tests (plan D3): bid › "the max from the API before the first bid…", "once per user and drop…" and "a first
bid: the ask, then C1…" tapped "Got it" 10 ms after the bar opened C1, which is now the double tap; each waits out
`TAP_LATCH_MS` first. Same in `e2e/live-room.spec.ts` and `e2e/live-demo.spec.ts` (600 ms, as the first already did
before its second tap).
