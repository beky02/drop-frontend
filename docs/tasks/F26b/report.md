# F26b — report

## Tests proven
| Test | Broken to see it fail |
|---|---|
| drops filter › 23:59 Addis today, 00:01 tomorrow; a skewed phone corrected by the offset | Today in UTC, not Addis → 2 failed |
| drops filter › signed out: no Joined chip | Joined always → 1 failed |
| drops filter › running first, then the soonest start | no running-first → 1 failed (after adding a late-to-start scheduled drop: with consistent data it stayed green) |
| drops filter › a category without copy gets no chip | APPLIANCE labelled → 2 failed |
