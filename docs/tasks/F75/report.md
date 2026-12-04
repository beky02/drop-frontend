# F75 report: API calls at 10,000 players, part 1 (the live drop)

## Review brief
- **The start and events (D4, D5, R2):**
  - the room reads REST for the user's state only when no `you` comes, or after a refusal but "too late"
    (`features/live/use-rest-due.ts`, moved from the waiting room; `room-screen.tsx`);
  - REST money counts only once read on this page (`use-room-user.ts` `hereOnly`);
  - the drop, `/me` and `/config` are read on mount only without data (`SOCKET_OWNED_READ`, `useConfig(…, { readOnMount: false })`).
- **The close (D1):**
  - the room holds its existing "Ended" state for a random 0–10 s, then opens the result (`useSpreadExit`). A cancel or
    a cold open leaves at once;
  - the result reads GET /result, plus the lost view's public latest bids;
  - e2e runs with no delay except F75's own budgets (`e2e/fixtures.ts`, mock builds only).
- **One writer (R1, `lib/user-numbers.ts` `writeUserNumbers`, a lazy chunk for the store):**
  - a `you` writes the cached wallet and drop/me, and a 201 writes its balance;
  - newest wins: a read of the same key already on its way is cancelled;
  - nothing is marked stale except drop/me when its receipts fall behind;
  - facts are written without the stale mark, and the close leaves `/me` alone.
- **A closed drop's snapshot reads nothing (D7).** The cancel's reads spread over 10 s (R3), with request 026 written.
- **Final data (R8, `packages/api` queries, `bid-log-screen.tsx`):**
  - AWARDED is final;
  - a 60 min gcTime for by-code, the result, latest bids, an ended drop's log, drop/me and drop;
  - the result's lifetime is forever except for the winner's AWARDED result;
  - the pending poll is jittered from the start (D8).
- **The read log (R7):** `?readlog=1`, a lazy chunk, `window.__dropReadLog()`.
- **Risk:**
  - money: the writer's ordering, and the read-here gate (D4);
  - live: the exit delay, the REST gate's timers and the refused-bid rule;
  - D1 deviates from the spec's "render from `closed`", told to the PM on 4 Dec, no answer yet.
- **Outside owns:** `config/use-config.ts` and `bid-log-screen.tsx` (now in the spec's owns), and `e2e/fixtures.ts`
  (one init script).
- **Not done:** Home and the lists (F75b); a result rendered from `closed` (needs 026); the 20:14:33 me/drops repeat
  (lane B's files).

## Automated gate (lean, before review)
| check | result | command |
|---|---|---|
| check | PASS on 130f8072 (the first run failed on Prettier only, for six files edited by script; fixed) | `pnpm check` |
| build | PASS: static export and the release build's checks. The read log is its own chunk, which neither `/drop/live`'s nor `/drop`'s HTML loads; the mock-only close delay key isn't in the release build | `pnpm build` |
| size | PASS (the commit "load the writer when the store starts"): `/drop/live` **288.84 kB** (main 286.66, +2.18); `/drop` 289.52 (289.41); `/` 288.31 (288.19). The first run had `/drop` at 290.11 kB, 105 B over, with the writer in `lib/live.tsx`; it is now its own lazy module (D11) | `pnpm size` |
| area e2e | PASS: api-calls-live, api-calls, live-room, wait-room, result, bid-log, connection-room. 179 passed; `wait-went-offline` (am, en) failed on the lazy writer's chunk, which loaded only with the `you` after the test went offline. Fixed: the store loads the writer when it starts, a failed load marks the numbers stale and the next write retries (`live-writer.test.ts`, proven). Re-run: wait-room + api-calls-live 37/37 | `pnpm exec playwright test … --project=static` |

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
- `lib/live.test.tsx` "F75 R1: newest wins…": writing without cancelling the read on its way → red (its late 8,500
  replaced the written 7,500). The first version (tracking read starts, re-applying over a late answer) was proven the
  same way, then replaced by the cancel for size (D11).
- `lib/live-writer.test.ts` "the writer's chunk won't load…": no fallback → nothing marked (red).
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

## Self-review
- Server is right: nothing optimistic. The writer writes only server numbers (a `you`, a 201's `balanceAfterSantim`);
  bids still lock until 201/409.
- Money: integer santim, nothing computed (no balance minus fee). Every number on screen is a `you`, a bid answer, or
  REST read on this page (D4's `hereOnly`, the room's `walletHere`).
- Clock: no new countdown. The room's exit delay is a one-shot timer, cleared on unmount.
- Idempotency: unchanged.
- New values: `walletHere` feeds `topupRoomSantim` and the balance fallback; REST's state is gated by `answeredHere`.
- Async tests wait for their reads: the e2e settles on the mock log, and the units advance by `YOU_WAIT_MS` /
  `CLOSE_SPREAD_MS`.
- Static export: no server feature. The read log's recorder is a dynamic `import()`.
- Boundaries and privacy: the read log holds keys only, with long digit runs hidden, and never data.
- Copy: no new string.
- Screens: none added or changed. The room's existing "Ended" state shows up to 10 s longer after a close (e2e (3) and
  room unit D1).
- Docs: the plan's D11–D15 and Files match the code.

## The 20:14:30 and 20:14:46 bursts (scope 4)
The page left the room and came back; it wasn't idle traffic (plan D10). The room can't make 4 of the 7 reads at
20:14:30–33:
- me/drops: only Home, Drops, My drops, Me and Detail read it;
- drops?status: only Home, Drops and My drops read it;
- the room has no shell.

The reads match page by page:
- 20:14:30 (wallet, me, me/drops, drop) is Detail's mount;
- 20:14:32.9 (drops?status ×2, me/drops) is a list page;
- 20:14:46 (me, drop/me, wallet) is the room's own mount set, which F75 now makes free: (1) and the D5 unit, a mount
  past every lifetime reads nothing.

Why the live log shows nothing:
- the socket stayed open because a live card on Detail or Home kept following the A17 (one socket for the app);
- the live log has no page entries, so a Back, a swipe or a tap leaves no trace there.

Handed on: the 20:14:33.457 me/drops repeat, 0.5 s after the lists answered, is in lane B's files (My drops' overdue
rule or the lists' `onSuccess`). Told to the PM for F75b. Follow-up: F62's log could note page changes.
