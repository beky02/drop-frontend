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
| `live-room.test` › a newer bid by someone else shows outbid at once, with one outbid haptic (AC 2) | the outbid haptic removed |
| `live-room.test` › the clock reads deadlineAt − serverNow within 250 ms (AC 3) | the clock given offset 0 (the phone's clock) |
| `live-room.test` › a spectator gets no bid bar (AC 4) | spectators given the player bar |
| `live-room.test` › closed → the result; cancelled → the result (AC 5) | closed / cancelled sent to the detail page |
| `live-room.test` › a malformed row keeps the clock and the button (AC 7) | the boundary around the feed removed |
| `live-room.test` › 'Reconnecting…' is read in the always-mounted live region (AC 8) | the region mounted together with the banner |
| `live-room.test` › two phase.soon within 3 s each show 3 s (AC 8) | the banner's `key` removed |
| `live-room.test` › before the user's own state answers: 'Checking your bids…' | syncing shown as `sending` |
