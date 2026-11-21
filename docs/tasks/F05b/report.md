# F05b — report

## Tests proven

Each new test failed once against the behaviour it guards, broken on purpose (then restored):

| Test | What was broken |
| --- | --- |
| `problem.test.ts` › "a busy 503 INTERNAL carries Retry-After as retryAfterS…" | `Retry-After` read on a 500 instead of a 503 |
| `queries.test.ts` › "dropMeQuery reads GET /drops/{dropId}/me under the drop's prefix…" | key `["drop-me", id]` (outside the drop's prefix) |
| `browser-support.test.ts` › "refuses a scope that isn't 1–64 letters, digits, - or _…" | the scope check skipped |
