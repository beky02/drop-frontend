# F26b — report

## Tests proven
| Test | Broken to see it fail |
|---|---|
| drops filter › 23:59 Addis today, 00:01 tomorrow; a skewed phone corrected by the offset | Today in UTC, not Addis → 2 failed |
| drops filter › signed out: no Joined chip | Joined always → 1 failed |
| drops filter › running first, then the soonest start | no running-first → 1 failed (after adding a late-to-start scheduled drop: with consistent data it stayed green) |
| drops filter › a category without copy gets no chip | APPLIANCE labelled → 2 failed |
| Drops › the sub line prices joining from the cheapest open drop | the first drop's fee (a joined live one) → 2 failed |
| Drops › no open drop loaded: no price line | the line always drawn → 5 failed (formatting a missing fee) |
| Drops › the chips filter the cards; Live now keeps only live ones | the filter ignored → 2 failed |
| Drops › a filter with nothing in it: the end card's copy | no empty-filter copy → 1 failed |

## Found by the first e2e run
- The kit FilterChips' 48 px hit area was a `::before`; checkScreen measures the control's own box (36 px): the button
  is now the 48 px target with the pill drawn inside it (kit test updated).
- The inline "How it works ›" link was a 16 px target: 16 px of inline padding make its box 48 px without moving the
  line.
