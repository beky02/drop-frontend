# F10a — report

## Tests proven
| Test | What was broken to see it fail |
| --- | --- |
| `store.test.ts` › "a raise at or below the pending one keeps its time; a new raise restarts the shared wait" | red before the fix: every raise restarted `pendingEffectiveAt` |
| `store.test.ts` › "a break never shortens the one already running" | red before the fix: a 24 h break replaced a 30-day one |
| `store.test.ts` › "amounts must be integer santim within the contract's range" (30001, 200001 added) | red before the fix: no maximum, 200 |
