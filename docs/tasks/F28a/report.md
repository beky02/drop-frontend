# F28a — report

## Size: before and after
| route | before (main 4be8e0c, F30a merged) | after |
|---|---|---|
| `/drop/live` | 285.91 kB | — |
| `/drop/wait` | 278.84 kB | — |
| shared base (a placeholder route) | 256.8 kB | — |

## Tests proven
| Test | Broken to see it fail |
|---|---|
| roomExit › the lobby → the join sheet (AC2) | the not-joined check removed → 2 failed |
| roomExit › joining closed → Detail (AC2) | the join sheet always → 1 failed |
| roomState › safer play off: no limit state (AC3) | the safer-play gate removed → 1 failed |
| roomState › top-ups off: the demo button (AC3) | the top-up offered in phase 1 → 1 failed |
| roomState › past the ceiling: Still checking (AC3/AC4) | no checking state → 1 failed |
| roomState › the spend line against maxBids (AC3) | maxBids ignored → 1 failed |
| useBid › Placing until ceiling + 1 s, Still checking exactly then, the same-key resend (AC4) | the first try waits the whole window → 1 failed; checking at the ceiling, not + 1 s → 1 failed |
| useBid › a double tap sends one bid (AC4) | the in-flight guard removed → 1 failed |
