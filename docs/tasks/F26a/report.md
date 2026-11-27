# F26a — report

## Tests proven
| Test | Broken to see it fail |
|---|---|
| winners handler › lists every awarded drop, newest closedAt first | oldest first → 3 failed |
| winners handler › the phone mask only for a winner who opted in | everyone masked → 1 failed |
| winners handler › q matches the product name or the code | `q` ignored → 1 failed |
| DropCard › no CTA (a paused drop the user hasn't joined) | a CTA always rendered → 1 failed |
| DropCard › no prize from the API (null) | the prize column always → 1 failed |
| ClockPanel › no phase yet: the plain panel, no phase words, never red | a phase always (WARMUP) → 1 failed |
| AppHeader › Home's logo: the mark before the wordmark | the mark's marker removed → 1 failed |
