# F06a — report

(F06's first sub-task; F06b and F06c follow with their own reports.)

## Tests proven
| Test | What was broken to see it fail |
|---|---|
| `BidButton.test` › syncing … aria-busy, locked | `busy` only for `sending` |
| `StatusLine.test` › monthly: "You've reached your monthly limit (ETB 2,000)" | monthly read the daily copy |
| `BidButton.test` › paused / monthly locked rows | written before the states existed: "no look for {state}" |
| `room-state.test` › isLeader alone …: outbid; no handle known yet: not leading | leading without the handle check |
| `user-state.test` › `you` wins; fee and bid number come from one object (AC 6) | `nextFeeSantim` taken from the fallback while `you` is there |
| `room-state.test` › C9b hint only at the max | `hintAll` always |
| `room-state.test` › a usable free token pays: no limit | limits checked on the full fee with a token |
| `user-state.test` › the newer of the last `you` and the REST answer wins | the last `you` always wins |
| `room-state.test` › final phase: paused | the final-phase check removed |
