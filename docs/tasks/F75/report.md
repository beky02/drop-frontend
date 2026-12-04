# F75 report: API calls at 10,000 players, part 1 (the live drop)

## Tests proven
Each new test fails with the behaviour it guards undone, and passes with it.
- `lib/live.test.tsx` "F75 D7: a closed drop's snapshot … reads nothing": `onSnapshot` going on to wait for a `you`
  after `markClosed` → an extra `[DROP, "snapshot"]` refetch (red); restored (green).
- `room.test.tsx` "F75 D1: after a close the room shows its end for its own random delay, then the result": no hold
  (`holding = false`) → `replace` called at once (red).
- `room.test.tsx` "F75 D5: a mount past every lifetime reads nothing": the drop read on mount again
  (`refetchOnMount: true`) → `GET /drops/{dropId}` (red). Before `use-bid.ts`'s config read was fixed, the same test
  caught `GET /config` (red).
- `room.test.tsx` "F75 D4: REST's money only once read on this page": REST counting whatever the cache held
  (`answeredHere = true`) → the bar shows the cached "Bid back · ETB 30" instead of "Checking your bids…" (red). The
  first version cached only the wallet and stayed green with this mutation (the drop state was missing anyway), so it
  now caches both.
- `room-bid.test.tsx` "F75 D4: a bid too late reads nothing": "too late" counted as a refusal → wallet and drop/me
  read (red).
- `room-bid.test.tsx` "F75 D4: a refused bid (the fee moved) reads the user's state once": no refusal rule → nothing
  read, the room stuck on its last `you` (red).
- `result.test.tsx` "F75 D8: the first half minute is jittered too": see the e2e and gate sections.
