# F30a — report

## Tests proven
| Test | Broken to see it fail |
|---|---|
| smartButton › a leading, zero-bid or not-live row is never urgent | zero-bid rows counted → 1 failed |
| smartButton › top-ups on: nothing after 1 and 2 | the top-up guard removed → 1 failed |
| smartButton › waits for what it doesn't know yet | no wait on unloaded rows → 1 failed |
| smartButton › 3. demo low / equal covers it | equal counted as low → 2 failed |
| locale › the screen changes at once, then the PATCH (AC4) | no immediate switch → 2 failed |
| locale › a failed save keeps the choice; /me's old locale doesn't undo it (AC4) | revert to the previous locale on error → 2 failed |
| Me › a switch is locked until the server answers, then the server's value (AC4) | the requested value shown while saving → 1 failed; no lock → 1 failed |
| Me › a failed save toasts, the switch stays on the server's value (AC4) | no toast → 1 failed |
| Me › only the own mask (AC3) | the public mask on the own screen → 1 failed |
| Me › Play safe hidden; no Practice before F35 (AC5) | Play safe always → 1 failed; Practice always → 1 failed |
| language sheet › a failed save keeps the choice and toasts | the toast worded in the language tapped from → 1 failed |
| acting-as › language: a 200 after a hand-over changes nothing | the answer applied without the identity check → 1 failed |
| acting-as › language: a 401 after a hand-over changes nothing | onError called without the identity check → 1 failed |
