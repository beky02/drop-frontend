# F30a — report

## Tests proven
| Test | Broken to see it fail |
|---|---|
| smartButton › a leading, zero-bid or not-live row is never urgent | zero-bid rows counted → 1 failed |
| smartButton › top-ups on: nothing after 1 and 2 | the top-up guard removed → 1 failed |
| smartButton › waits for what it doesn't know yet | no wait on unloaded rows → 1 failed |
| smartButton › 3. demo low / equal covers it | equal counted as low → 2 failed |
