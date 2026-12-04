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
- `result.test.tsx` "F75 D8: the first half minute is jittered too": with `Math.random` at 0.5 the gaps are 4 s; the
  fast phase without its jitter gives 3 s gaps (red on the first version of the test, before the gaps were measured).
- `lib/live.test.tsx` "F75 R1: a you's numbers go into the cached wallet and drop/me…" and "the receipts…": the writer
  marking stale instead of writing → both red.
- `lib/live.test.tsx` "F75 R1: newest wins…": no re-apply after a read requested before the write → red (the read's
  8,500 replaced the written 7,500). It also first caught a read started before the writer watched the cache (fixed:
  the writer watches from when it's made, and treats a read in flight at the write as earlier).
- `lib/read-log.test.ts` "each read's cause…": the cause decided at once, not after TanStack's listeners → the focus
  read classified as `refetch` (red); deciding it once the notice has finished → green.
- e2e `api-calls-live.spec.ts` on main d13eb4e2's build (today's code), then on F75's:

  | budget | main d13eb4e2 | F75 |
  |---|---|---|
  | (1) the start | red: drop, drop/me, wallet | `{}` |
  | (2) 10 events | `{}` (green already: no read per event before F75) | `{}` |
  | (3) the close | red: the room left at once, no Ended state held | result 1, latest bids 1, after the 3 s delay |
  | (4) a result again after 31 s | red: the result read again | `{}`; bid log: its log and drop/me only |
  | (5) reopened after 31 s | not reached (3 failed first) | `{}` |

## Contract requests
- [026: the close and the cancel without a REST read](../../contract-requests/026-close-and-cancel-without-reads.md)
  (proposed). Needs a drop-backend task; until then the close's one jittered read and the cancel's 10 s spread.
