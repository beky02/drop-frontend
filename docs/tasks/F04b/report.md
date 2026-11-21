# F04b — report

## Tests proven

Each acceptance test was made to fail once by breaking what it guards, then restored (Phase 2, step 3).

| Test | What was broken |
| --- | --- |
| `queries.test.ts` › dropQuery … keyed by the id and whether a session sent it | the drop key without `signedIn` |
| `FeeTable.test.tsx` › without an entry fee there is no entry row … | the entry row kept at 0 (`entryFeeSantim >= 0`) |
| `FeeTable.test.tsx` › lists the entry fee, then every bid with the running total … | each total = its own fee (no `cumulativeSpend`) |
| `cta.test.ts` › a JOIN_CLOSED answer while joining was open: G5 | the `JOIN_CLOSED` answer ignored |
| `preset.test.ts` › picks the smallest preset that covers the shortfall | `>` for `>=` (ETB 50 short → ETB 100) |
| `join-key.test.ts` › a stored value that isn't a UUID v4 is never sent | the stored value returned unchecked |
