# F07b — report

## Tests proven

| Test | What was broken to see it fail |
| --- | --- |
| `use-topup.test.ts` › "a create answered 409 BALANCE_CAP / FLAG_OFF / ON_BREAK / EXCLUDED / TOPUP_CLOSED_FINAL_PHASE keeps its key (R19)" | the code before the fix (`endsCreate` ended every coded answer but 401/403): 5 failures, `pending.opening()` was null |
| `use-topup.test.ts` › "a poll answered 404 ends the polling and keeps it" | the code before the fix: 60 polls, not 1 |
| `use-topup.test.ts` › "the polling ends once another screen released the order (F04e A6)" | the code before the fix: 60 polls, not 1 |
| `pending-topup.test.ts` › "released: only when storage says the order is gone — never when it can't say" | `released()` without the `record !== undefined` guard (a failed read counted as released) |
