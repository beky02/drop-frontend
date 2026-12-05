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
  - D1 (hold the room, then one read) and D2 (+1 token-less read) depart from the spec's first wording: the PM accepted
    both on 5 Dec.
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

## Size after F75b (main 818127ab merged)
- With main's F75b, `/drop` was 289.94 kB before F75. With F75 merged in, `/drop` measured **290.06 kB, 62 B over**, even
  with the list-row patch already in the lazy chunk.
- F71's `markDropChanged` (with the event window, the facts and the rows) and the read log's switch moved into the
  writer's lazy chunk, which loads when the live store starts. If the chunk can't load, the drop is marked for its next
  reader, as before F75.
- Re-measured: `/drop` **289.55 kB** (main 289.94), `/drop/live` **289.77**, `/` 288.78, `/drop/wait` 284.44, `/drop/result`
  281.94.
- One lane B test changed (`my-drops.test.tsx`): with F75's row patch and F75b's "Active shows no ended row", a drop that
  closes while My drops is open leaves Active at once. It fails with the row patch off.

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 the budgets, each red then green | PASS (4 of 5 red on main; (2) was already green) | `e2e/api-calls-live.spec.ts`: (1) the start `{}`, (2) 10 events `{}`, (3) the close: result 1 + latest bids 1 after the room's 3 s delay and nothing meanwhile, (4) a result again after 31 s `{}` and its bid log with no result read, (5) the closed drop reopened `{}`. Red on main d13eb4e2's build (the table under Tests proven). R8's 10-minute case: `drops.test.ts` "an ended drop reopened … even after 10 min" |
| 2 money from a read here, a bid/join answer or a `you` | PASS | room unit "F75 D4: REST's money only once read on this page"; room-bid "a refused bid … reads the user's state once" and "a bid too late reads nothing"; the writer's tests (whole server values, only into cached data, newest wins); room-bid M1 (a 201's balance written, never the cached one) |
| 3 tonight's flow replayed | PASS (AC 3 as the PM reworded it, 5 Dec) | (1), (2) and (3) in one run: the start 0 reads and 0 tickets, events 0, the close 1 private read + 1 token-less read after the delay |
| 4 verify, smoke, size | PASS | the final verify below (green on the second e2e run); size `/drop` 289.55, `/drop/live` 289.77 kB; the smoke below |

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
  read (red). The bar keeps a held `you` over REST, as on main (review L3: a follow-up, not F75's).
- `result.test.tsx` "F75 D8: the first half minute is jittered too": with `Math.random` at 0.5 the gaps are 4 s; the
  fast phase without its jitter gives 3 s gaps (red on the first version of the test, before the gaps were measured).
- `lib/live.test.tsx` "F75 R1: a you's numbers go into the cached wallet and drop/me…" and "the receipts…": the writer
  marking stale instead of writing → both red.
- `lib/live.test.tsx` "F75 R1: newest wins…": writing without cancelling the read on its way → red (its late 8,500
  replaced the written 7,500). The first version (tracking read starts, re-applying over a late answer) was proven the
  same way, then replaced by the cancel for size (D11).
- `lib/live-writer.test.ts` "the writer's chunk won't load…": no fallback → nothing marked (red).
- Review fixes, each red before its fix and green after (not re-reviewed):
  - `live.test.tsx` "a write that cancelled a fuller read reads again for the screen holding it" (M1, Q1): red (one read,
    the old `topupRoomSantim` 50,000 kept) → green (a second read after the write, 20,000).
  - `live.test.tsx` "an older seq never writes over a newer one" (M2): red (the 201's older 7,500 over the newer 6,500)
    → green.
  - `room-bid.test.tsx` "after the 201's own you came, a later resubscribe … reads nothing" (L1): the old `youSeq`
    condition → wallet and drop/me read (red) → green.
  - `room.test.tsx` "a resync during the close's wait reads nothing; leaving during it never sends the user on" (L2,
    L4): the gate without `running` → wallet and drop/me read (red) → green.
  - `read-log.test.ts` "a run of digits someone typed … is hidden" (SEC1): with `/\d{6,}/`, "0911 234 567" and
    "+251-911-234-567" stay visible (red) → green.
  - `drops.test.ts` the 10-minute reopen now holds the drop read too (S6), 4 reads then none.
- After the review, at the PM's request (5 Dec; F75b R5), `live.test.tsx` "F75: the lists' rows":
  - "an event's status and start go into the drop's rows only…": red before `patchRows`, green after;
  - "newest wins: a list read within 6 s…": red before; with the re-read branch removed alone, red again; green with it.
  Not reviewed. Its size is to be measured by the final verify: ~0.49 kB gzipped standalone, so `/drop` should land
  about 289.8–289.9 kB of 290. If it goes over, the row patch moves into the lazy writer chunk.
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

## Final verify (main 818127ab merged, d628da95), under final-verify.lock, on AC
- **Attempt 1, red, environment:** `caffeinate -i pnpm verify`.
  - Passed: check (mini-app 126 test files, root 429 tests), build, size (no route over), and the live project (106).
  - Static project: 1,029 passed, 15 failed, 2 flaky. The 15 failures were all of `connection-room.spec.ts`, retries
    included: after a socket drop the room stayed "Reconnecting…". The 2 flaky were waiting-room reconnect cases in
    `connection-screens.spec.ts`. For a stretch of the run, the fake live server took no reconnects.
  - Alone, both specs passed 38/38, and `room 1` passed on its own.
- **Attempt 2, the e2e projects that hadn't finished:** static **1,045 passed, 1 flaky**; dev **2 passed**.
  - The flaky one is `live-room.spec.ts:142` live-joined-toast-en, F62's known race: a `sheet=join` URL after a live
    join, at `e2e/live-room.ts:283`. It passed on retry.
- Size in that build: `/drop` 289.55 kB, `/drop/live` 289.77 kB.

## Smoke (local drop-backend): green
`pnpm smoke` passed 43/43 (6.7 min). It ran under smoke.lock, on AC, with `DROP_PORT_BASE=4173` and two dev admin tokens,
after `make seed-drop` and `make seed-drop MINUTES=36`.

## Review findings
Six reviewers on d4fff3b2: spec FAIL (2 MAJOR, both the PM's call, since accepted), quality PASS, money FAIL (1 MAJOR,
fixed), live-clock FAIL (1 MAJOR, fixed), contract PASS, security PASS. No BLOCKER or MAJOR open.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| S1 | spec | MAJOR | D1: the result opens up to 10 s after the close, not rendered from `closed` at once | resolved: the PM accepted D1 (main 3ab7c5a1, 5 Dec), recorded in plan |
| S2 | spec | MAJOR | D2: the close is ≤ 1 private + ≤ 1 public read, AC 3 said ≤ 1 | resolved: the PM accepted D2 and reworded scope 5 and AC 3 (main 3ab7c5a1); request 026 asks for `closed.lastBids`, so the close needs 0 reads once it lands |
| M1 | money (Q1 quality, C6 contract) | MAJOR | a write that cancels a fuller read leaves the fields a `you` lacks stale yet "read here" (phase 2's top-up room; Help's receipts) | fixed: after a cancel lands, the screens holding that read read again (`refetchQueries` active), test red → green |
| L1 | live-clock | MAJOR | the "201 without its `you`" wait restarts on every later resubscribe, so slow resyncs read REST | fixed: latched once the 201's `you` came; later clears are `useRestDue`'s, test red → green |
| L2 | live-clock | MINOR | no D7 rule in the room's gate during the close wait | fixed: the gate runs only while the drop runs and has no end; test red → green |
| L4 | live-clock | MINOR | no test for leaving during the wait | fixed: in L2's test (no `replace` after unmount) |
| M2 | money | MINOR | writes not ordered by seq (a 201 after a later `you`) | fixed: the writer keeps each drop's newest seq; test red → green |
| SEC1 | security | MINOR | the read log hid only unbroken 6-digit runs | fixed: separators allowed; test red → green |
| Q2 | quality | MINOR | the bid log's `final` from an unwatched cache read | fixed: from its drop read, which keeps `FINAL_GC_MS` |
| Q4 | quality | MINOR | (a) `toContain` allowed double reads; (b) the refusal test's title; (c) fixed 20 ms sleeps in live-writer.test | fixed: exact lists; title says what it proves (L3); `vi.waitFor` |
| Q5 | quality | MINOR | the close wait restarts if the exit's link changes | fixed: latched on the first exit |
| Q6 | quality | MINOR | stale comment; an export and parameter nobody uses; a repeated option; the read log's import without `.catch` | fixed |
| S5, S7 | spec | MINOR | new files outside owns; plan lines out of date | fixed: spec owns and plan updated |
| S6 | spec | MINOR | the 10-minute test lacked the drop read | fixed |
| S4 | spec | MINOR | the gate record predates the last code commit | fixed by the final verify below |
| C1–C4 | contract | MINOR | request 026: a wrong spend in the example, the final `you`'s fields after a cancel, `cancelled`'s refetch line, a repeated `endedAt` | fixed in the request |
| C5 | contract | MINOR | the e2e mock's result disagreed with its `closed` | fixed: winner, winning bid, totals and times match |
| S3 | spec | MINOR | README's row still `todo` | rejected: in lane mode the PM owns README (the task skill) |
| Q3 | quality | MINOR | two owners for the "no `you` after a 201" rule (the room's wait and the store's `noYou`), one read only by timer order | follow-up (F12-style cleanup): the store's timer starts first (in `onSettled`), so one read today |
| L3 | live-clock | MINOR | a refusal's REST read can't move a bar that holds a `you` | follow-up: pre-existing on main (`userStateOf` prefers `you`); the backlog's F06b "a fresh `you` after a 409" |
| M3 | money | MINOR | phase 2's top-up `readRoom` can get a cancelled read's old room | follow-up for phase 2 (`flags.topup` off): the sheet reads with its own key or retries once |

Notes:
- The contract copy is 0.13.38 and drop-backend is 0.13.40 (descriptions only): a `contracts: sync` is due, not F75's.
- The bell's and `useBid`'s config with `readOnMount: false`: a mid-session flag change reaches the room when another
  screen reads `/config` (F75b's lifetime decides).
- After a cancel, the result's GET /result goes out at once for every player (only drop/me and the wallet are spread):
  026's final `you` removes it.

## Gaps
- The fixes above weren't re-reviewed (the owner's one-pass rule): M1, L1, L2, M2, SEC1 and the MINORs, for F12-style
  re-review.
- The 10,000-player claim is shown by budgets in a mock build and the code paths, not by a load test (drop-backend's
  B-task, the review's item 8).
- Flaky in the final verify: live-joined-toast-en (F62's known join race, for the PM's triage). The first run's
  connection-room red didn't reproduce alone or in the full re-run.
- The 20:14 bursts' page change is inferred from which screens make those reads. The live log has no page entries to
  prove it.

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

## What changed
- **The live room makes no read when a drop goes live or per event.** REST for the user's state is read only when no
  `you` comes, or after a refused bid but "too late". The drop, `/me` and `/config` are read on mount only without data.
  Money shows only from a `you`, a bid answer, or REST read on the page.
- **The close is spread.** The room holds its "Ended" state for a random 0–10 s, then the result makes one private read
  and one token-less read. An ended drop's data is read once per session and kept for 60 min (AWARDED counts as final).
- **One writer (`lib/user-numbers.ts`, a lazy chunk loaded when the store starts):**
  - a `you`'s and a 201's numbers into the cached wallet and drop/me (whole values, newest seq wins, a read on its
    way cancelled and read again for its screens);
  - an event's facts into the drop's read and the lists' rows.
  - It holds F71's `markDropChanged` too, which leaves every page's first load.
- **A closed drop's snapshot reads nothing.** A cancel's reads spread over 10 s. The pending poll is jittered from the
  start.
- **`?readlog=1` read log**, lazy; **request 026** for the close and the cancel without a read;
  **`e2e/api-calls-live.spec.ts`**, the five budgets.

## Deviations from the design
- D1 and D2 (the close): accepted by the PM on 5 Dec. No screen, state or copy changed. The room's existing "Ended" state
  shows up to 10 s longer.

## Follow-ups
- L3: a refusal's REST read can't move a bar that holds a `you` (pre-existing; F06b "a fresh `you` after a 409").
- Q3: one owner for "no `you` after a 201" (the room's wait vs the store's `noYou`).
- M3 (phase 2): the top-up sheet's own room read when a `you` cancels it.
- Phase 2: the room's wallet still reads on mount with `flags.topup` on (`topupRoomSantim`).
- F62's live log could note page changes (the 20:14 bursts).
- Request 026 to drop-backend (the PM relays it); once synced, render the close and the cancel with no read.
- Re-review of the fixes made after the review (M1, L1, L2, M2, SEC1, the MINORs), the list-row patch, and the move of
  `markDropChanged` into the lazy chunk.
- The live-joined-toast race (flaky in en this time, am in F62).
