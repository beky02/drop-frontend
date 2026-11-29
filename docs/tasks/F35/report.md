# F35 — report

## Tests proven
Each test went red with the break named, then green with it undone.

| test | what was broken |
|---|---|
| engine › phases follow core-ts for the phases given | a fixed 30 s reset instead of core-ts's `newDeadline` |
| engine › seed %i: bots never bid … while leading … | the leader allowed to bid again |
| engine › seed %i: bots never bid after 0:00 … | bots scheduled up to 5 s past the deadline and played there |
| engine › seed 0: … the round ends | no stopping chance and no ladder limit (the round never ends) |
| engine › seed %i, a ladder of one bid: each bot bids at most once | the ladder limit removed |
| engine › the same seed gives the same round | `Math.random` instead of the seeded source |
| engine › your bid resets the clock … and makes you the leader | your bid accepted while you lead |
