# F75 plan: API calls at 10,000 players, part 1 (the live drop)

auto-approved (chain mode, lane A; the PM, 4 Dec 2026: "Start F75 in this worktree with /task F75 auto").

## Understanding
Every read a player's phone makes at a shared moment is made by every player in that second. At 10,000 players that
is ~50,000 reads when a drop goes live and ~50,000 when it closes. The socket already carries what the room needs:
snapshot, bids, `you` with the money numbers, lifecycle facts, and `closed` with the winner. F75 makes the room
read nothing when the drop goes live and nothing per event. At the close each player makes one private read
(GET /result, the player's own part) at a random moment within 10 s. An ended drop is read once per session. The
staging evidence (staging-run-2026-12-04.txt) is traced read by read in D9; the two unexplained bursts are D10.

## Doc conflicts and decisions
None needs the owner: no fee, limit, refund or copy rule changes. The PM was told D1, D2 and D6 (4 Dec, with a
default). **The PM accepted D1 and D2 on 5 Dec 2026** (main 3ab7c5a1: scope 5 and AC 3 reworded to "≤ 1 private + ≤ 1
token-less read at the close, after the delay; 0 once request 026 lands").
- **D1 The close: the room holds its "Ended" state for a random 0–10 s, then opens the result.** The spec's "the
  result renders from `closed` at once" would need a new result state: the outcome without the player's part. It
  would also need a won/lost line before `mine.won`, which F08a AC 2 forbids (a win only from `mine.won`, never by
  comparing handles). The room already shows the end (0:00, the bar's "Ended" state, the winner as the leader). On
  `closed`, or an over status, after the room has shown the drop running, it waits a delay picked once per room in
  [0, `CLOSE_SPREAD_MS` = 10 s) and then replaces itself with the result. A room opened on an ended drop leaves at
  once. A cancel leaves at once too: it is not "the close", and its money moved. The result page then reads GET
  /result, the one read; its drop, `/me` and `/config` come from the cache. No new screen, state or copy:
  `touches_ui` stays false.
- **D2 The lost view's "How it was won" keeps its latest-bids read, after the same delay.** It is public and
  token-less, so B31 shares the answer. The socket's `BidRow` can't stand in: it has no `bidNumber` or hashes, and
  "How it was won" shows the runner-up's "bid N". So the close budget is ≤ 1 private read (result) + ≤ 1 public read
  (latest bids).
- **D3 What a "read" is for the budgets:** every GET to the API. `POST /live/ticket` is budgeted on its own: 0 at the
  start, because the waiting room's socket carries over. `POST /auth/refresh` is not counted: it follows the token's
  age, not the moment (the 20:05:00 refresh happened because the token was 15 min old).
- **D4 The room's REST fallback reads only without a `you`, as the waiting room does (F57c D4).** `useRestDue` moves
  from wait-screen.tsx to features/live/use-rest-due.ts, so both pages share it. The room's `/drops/{id}/me` and
  `/wallet` are read only when no `you` came (lobby, offline, stopped, no `you` within `YOU_WAIT_MS` of a snapshot,
  no answer within `ANSWER_WAIT_MS`), or when a bid was refused for any reason but "too late". A fee change needs the
  server's next fee; a refusal at 0:00 changes nothing. Once due, the read always goes out, and the room quotes REST
  only once it has answered for this page (F57: `isFetchedAfterMount`, lifetimes from `useStaleUntilReadHere`), as
  the waiting room's card does. The room's own `/wallet` observer (`topupRoomSantim`, the balance fallback) follows
  the same gate, or reads when `flags.topup` is on (phase 2). Its balance fallback counts only once read here.
- **D5 The room reads the drop, `/me` and `/config` only when it has none:**
  - the drop also when the cache says SCHEDULED, since the room picks its `sub` from it. At the start, F71 has
    already put the `started` event's status into the drop's read;
  - REST's "joined" (the gate's `/drops/{id}/me`) only when the socket answers the lobby or the cached drop says
    SCHEDULED, which are the two decisions that need it;
  - the result page likewise reads its drop on mount only when the drop isn't ended, and its `/me` (the avatar) and
    `/config` (the share host) only when the cache has none.
  - `useConfig` gets an optional `{ readOnMount: false }`. That is `config/use-config.ts`, **outside owns**: lane B's
    config area, but separate from F75b's lifetime change (CONFIG_STALE_MS in packages/api).
- **D6 An ended drop's reads are kept for the session** (gcTime: see D15, 60 min):
  - `gcTime` `FINAL_GC_MS` (60 min, D15) on `dropByCodeQuery` (a code never moves) and `latestBidsQuery`;
  - the result page's observers of the drop and the result keep those reads too;
  - a result's lifetime is Infinity except for the winner of an AWARDED drop, whose claim moves it (lead's spec fix
    5; the claim flow invalidates it).
  - The bid log reads the result with the result page's key (`mine` = signed in), so "See all bids" doesn't read the
    result again. That is `features/bid-log/bid-log-screen.tsx`, **outside owns** (neither lane's, one line).
- **D7 A closed drop's snapshot moves nothing of the user's money** (no refund at a close). `onSnapshot` marks the
  user's lists (`markClosed`) and stops there: no wait for a `you` and no fallback read. At 20:19:22 a wallet read
  came 1.2 s after Home's live card subscribed to the A17, which had just ended. The fallback fired because a closed
  drop gets no `you`.
- **D8 The pending result's polling** keeps today's pace (3 s for 30 s, then 10 s), plus a jitter picked once per
  screen in [0, 2 s) on the fast phase too, so screens that land together don't poll together. "No faster than
  today" holds. Both reads stay: the pending line needs the drop's status (paused, ended).
- **D9 The staging timeline traced** (the reads by cause):
  - 20:05:00, the start: drop (F71 marked it stale), config (past 5 min), wallet and drop/me (the room's mount; the
    waiting room hadn't read them), me (past 5 min) → 0 with D4 and D5;
  - 20:18:29, the close: result, drop (marked stale by `closed`), me, latest bids, config → result plus latest bids
    after the delay (D1, D2, D5);
  - 20:19:22: wallet → 0 (D7);
  - 20:19:24 and 20:19:45, the two results: by-code (the A20's was garbage-collected 5 min after its room), result,
    latest bids;
  - 20:19:29 and 20:19:48: the bid log, not a second result visit. Its drop/me and bid pages are the log's own reads;
    its result is a second key (D6).
  - 20:09:23–20:10:11 (lists, Detail, wallet ×4): lane B's screens, except the room's mount at 20:10:11 (drop/me,
    config, wallet) → 0 with D4 and D5.
- **D10 The 20:14:30 and 20:14:46 bursts: the page left the room and came back.**
  - The room can't make 4 of the 7 reads at 20:14:30–33. me/drops (×2) is read only by Home, Drops, My drops, Me and
    Detail (`useJoined`); drops?status (×2) only by Home, Drops and My drops. The room has no shell (app/drop/live
    renders only the room).
  - The 20:14:30 set (wallet, me, me/drops, drop) is Detail's mount. 20:14:32.9 (drops?status ×2, me/drops) is a list
    page.
  - 20:14:46 (me, drop/me, wallet) is exactly the room's mount set: the gate's and `useRoomUser`'s reads, wallet and
    drop/me stale from the A17's `you`.
  - The socket stayed open, so the live log has no close. A screen outside the room (Detail's or Home's live card)
    kept following the A17 on the same client: one socket for the app.
  - There is no visibility or network change and no lifecycle event (drop-backend). The only app-driven way out of a
    running room is the lobby's join sheet, which needs a lobby answer and leaves no trace without a new `sub`. A Back,
    a trackpad swipe or a tap fits.
  - The 20:14:33.457 me/drops read, 0.5 s after the lists answered (a second one 3.4 s after Detail's), is in lane
    B's files (My drops' overdue rule or the lists' `onSuccess`): **handed to lane B** (the PM).
  - Proof here: the 10-events budget asserts the room makes no read at all, lists included. The room's return mount
    is the start's mount, which D4 and D5 make free.
  - Follow-up: F62's log could note page changes (the path, no query) so the next staging run shows them.
- **The architecture review's binding items** (spec, merged from main 6846d082 after this plan's first version):
  - **D11 = R1, one writer.** `writeUserNumbers(queryClient)` in lib/live.tsx; F75b calls it.
    - What it writes:
      - a `you` writes into the cached wallet (`balanceSantim`, `todaySpentSantim`, `dailyLimitSantim`) and the cached
        drop/me (`isRegistered`, `entryPaidSantim`, `bidsUsed`, `spentSantim`, `nextBidNumber`, `nextFeeSantim`,
        `isLeader`, `maxBids`);
      - a bid's 201 writes `balanceAfterSantim` into the wallet;
      - whole server values only: never balance minus fee, never a computed spend.
    - Where it writes: only into what the cache holds; nothing is created.
    - Newest wins: a read of the same key already on its way was requested before the write, so it is cancelled and
      the write lands once it has stopped. (A first version tracked each read's start and re-applied the write over a
      late answer; cancelling is simpler and smaller.)
    - Its own module, `lib/user-numbers.ts`. The live store loads it when it starts (an effect, so online and never in
      the prerender), and the room imports it for the 201. If the chunk can't load (offline since), the numbers are
      marked stale as before F75 and the next write tries again. Every route's first load stays as main's: `/drop` was 105 B over 290 kB with the writer
      in `lib/live.tsx`.
    - The store calls it where it marked them stale before: a snapshot with its `you`, a `you` that came after a
      snapshot or the user's bid. `refetchUserState("you")` marks nothing now.
    - One exception: the receipts. `you` carries no `MyDropState.bids` (the bid log's "(you)", Help's receipts). When
      a written `bidsUsed` runs past the cached receipts, drop/me is also marked stale for the next screen that shows
      them. The room's reads are gated (D4) and don't react.
    - Lifecycle facts are written without the stale mark (`takeFacts`). They also go into the drop's rows in the cached
      drop lists and My drops (`patchRows` in `markDropChanged`, the PM, 5 Dec: the review's "status and start written to
      the drop and list rows"; F75b's R5 relies on it). Only fields a row has, only where it says otherwise, keeping each
      list's age, and a list re-read within `EVENT_WINS_MS` takes them again (newest wins). No row is made up. The row
      patch itself is in the writer's chunk (user-numbers.ts `patchRows`), out of every page's first load. The close leaves `/me` alone; My drops (F75b's
      area) keeps its active-only invalidation.
    - The wallet fields `you` lacks (`topupRoomSantim`, the cap, waiting top-ups) are read when the top-up sheet or the
      wallet opens: F75b's, noted for the PM.
  - **D12 = R2.** `SOCKET_OWNED_READ` gets `refetchOnMount: false` ("only without data"). The room's `/me` and config
    use it (D5).
    - The two decisions that need a fresh read override it: the gate's drop when cached SCHEDULED, and REST's "joined"
      when the cache was marked by a join.
    - A gated read that turns on reads whenever its data is stale (TanStack's enable check), as before.
  - **D13 = R3.**
    - Contract request 026 is written up (`docs/contract-requests/026-…`, `/contract-request`):
      - `closed` carries the result's public fields;
      - a final private `you` after the close carries `mine` and `refundedSantim`;
      - `cancelled` gets a final `you`.
    - Until it lands: the close's one read (D1), and a cancel's drop/me and wallet reads spread over 10 s
      (`ENDED_REFETCH_SPREAD_MS` 2 s → 10 s).
  - **D14 = R7, the read log.**
    - `?readlog=1` (remembered for the visit as F62's switch), any build, off by default.
    - No page's first load carries it: the switch rides the writer's chunk, loaded when the live store starts
      (`startReadLog`). The recorder (a query-cache subscription) and the accessor `window.__dropReadLog()` /
      `.text()` are their own chunk. (Moved from `createMiniappLive` once F75b left `/drop` at 289.94 kB.)
    - Each entry: the time, the query key, how many screens hold it, and what started it. The cause is inferred:
      - `first`: no data yet;
      - `invalidated`: marked;
      - `mount`: an observer added in the same moment;
      - `focus` and `reconnect`: TanStack's managers;
      - `interval`: an observer with `refetchInterval`;
      - otherwise `refetch` (an explicit refetch or a retry).
    - Never an answer's data. The keys hold drop ids, tabs and codes, no personal data. The recorder backfills reads
      already in flight when it loads.
  - **D15 = R8, final data.**
    - Final means AWARDED, NO_WINNER, CANCELLED and every later final status. AWARDED is now final for the drop's read
      too: this changes F66b's C2, by the PM's decision of 5 Dec.
    - Its drop, by-code, result, latest bids, bid log pages and drop/me get `staleTime: Infinity` and `gcTime`
      `FINAL_GC_MS` = 60 min. This replaces D6's `Infinity` gcTime.
    - The bid log passes `final` (from its drop read) to `bidPagesQuery` and `dropMeQuery`. The result keeps its
      lifetime exception for the winner's own AWARDED result (the claim moves it) and its pending poll.
    - Budget: an ended drop reopened after 10 min reads nothing (a unit test with fake timers; e2e (5) covers 31 s).
- Backlog rows taken (the lead's brief): F22b Q2 (wait → live aborts reads in flight: moot once the room reads none
  at the start); F59's join.ts:12 comment. Left: F12i L1/L2/N1/N2 (lib/live.tsx's event-window code, which F75
  doesn't change); F12h Q5; F08a P1/P2 (already built: the 10 s slow phase with its jitter; D8 adds the fast phase's).
- `pnpm check` on main before starting: main d13eb4e2 is F62's verified tree plus board commits. Not re-run.

## Design
- **No contract operation added or changed.** The reads are GET /drops/{id}, /drops/{id}/me, /wallet, /me,
  /config, /drops/{id}/result and /drops/{id}/bids; the socket's `you`, `closed` and lifecycle messages.
- **`features/live/use-rest-due.ts` (new, moved):** `useRestDue(live, signedIn, [due, setDue])` and
  `ANSWER_WAIT_MS`, exactly as in the waiting room today. The waiting room imports them.
- **`features/live/use-room-user.ts`:**
  - `me` is read only when missing (the handle, and the month limit for REST's line);
  - a new option `hereOnly`: REST's state counts only once `/drops/{id}/me` and `/wallet` have answered since mount,
    their lifetimes from `useStaleUntilReadHere`. The room passes it; the waiting room keeps its own gating.
- **`features/live/room-screen.tsx`:**
  - the gate's drop read on mount only without data or when cached SCHEDULED;
  - its `/drops/{id}/me` enabled only for the lobby or a cached SCHEDULED;
  - `useSpreadExit`: a result exit after the room showed the drop running waits its delay (D1), and the room renders
    meanwhile;
  - `Room` runs `useRestDue` (due on a refused bid but "too late") and passes `readRest`;
  - the room's wallet is enabled when REST is due or `flags.topup`; the balance fallback only once read here;
  - `useConfig(api, { readOnMount: false })`.
- **`lib/live.tsx`:** D7 in `onSnapshot`. The refetch rules are otherwise unchanged: a snapshot with a `you` reads
  nothing (D11: its numbers are written); without one the fallback; a cancel reads after 0–10 s (D13); a bid's `you`.
- **`features/result/result-screen.tsx`:**
  - the drop on mount only when not ended, kept (`gcTime` `FINAL_GC_MS`, D15);
  - the result kept;
  - `YourResult`'s `/me` and `LostBody`'s `/config` only when missing;
  - D8's jitter.
- **`packages/api/src/queries/drops.ts`:** `resultStaleTime` (Infinity but for the winner of an AWARDED drop);
  `dropByCodeQuery` `gcTime` `FINAL_GC_MS`. **`bids.ts`:** `latestBidsQuery` `gcTime` `FINAL_GC_MS`. **`join.ts`:** the
  comment.
- **`config/use-config.ts` (outside owns):** `useConfig(api, { readOnMount?: boolean })`.
- **`features/bid-log/bid-log-screen.tsx` (outside owns):** `resultQuery(api, dropId, signedIn)`.
- Query keys unchanged. Error codes unchanged (a refused bid's codes only decide D4's due). No idempotency key.
- ETB amounts: each one still comes from a `you`, a bid answer, or a REST answer read since the page opened (D4). The
  result's money lines come from GET /result read on that page.
- No i18n key.

## Screens and states
No screen or state is added or changed. The room's "Ended" state (bar `ended`, clock 0:00) shows up to 10 s longer
after a close. It is the room's existing state (F28a `live-room` screens: `ended`), so no new screenshots.

## Files
- `apps/miniapp/src/lib/live.tsx`: D7.
- `apps/miniapp/src/features/live/use-rest-due.ts` (new): the REST gate shared by the waiting room and the room (D4).
- `apps/miniapp/src/features/live/use-room-user.ts`: `me` when missing; `hereOnly` (D4).
- `apps/miniapp/src/features/live/room-screen.tsx`: D1, D4, D5.
- `apps/miniapp/src/features/wait/wait-screen.tsx`: imports `useRestDue`/`ANSWER_WAIT_MS` from features/live.
- `apps/miniapp/src/features/result/result-screen.tsx`: D5, D6, D8.
- `packages/api/src/queries/drops.ts`, `bids.ts`, `join.ts`: D6; the comment.
- `apps/miniapp/src/config/use-config.ts` (**outside owns**: lane B's config area; F75b changes the lifetime in
  packages/api, not this file's signature): `readOnMount` (D5).
- `apps/miniapp/src/features/bid-log/bid-log-screen.tsx` (**outside owns**, neither lane's): the result screen's
  answer when it has one, else the shared token-less one as before (D6; F64 D1 kept).
- `apps/miniapp/src/features/live/use-bid.ts`: its `/config` (the decision ceiling) read only when missing (D5).
- `apps/miniapp/src/features/my-drops/my-drops.test.tsx` (**outside owns**, lane B's; one test): with F75's row patch
  and F75b's "Active shows no ended row", a drop that closes while My drops is open leaves Active at once. The old
  expectation (the card stays with "See the result ›") predates the two together.
- `apps/miniapp/src/lib/user-numbers.ts` also holds F71's `markDropChanged` (with `takeFacts`, `keptFacts`,
  `contradicts`, `EVENT_WINS_MS`), moved out of `lib/live.tsx` so no page's first load carries it: `/drop` measured
  290.06 kB with it there after F75b. The store calls it once the chunk is loaded; if the chunk can't load, the drop is
  marked for its next reader, as before F75.
- `e2e/fixtures.ts` (**outside owns**, shared e2e setup; one init script): every e2e test runs the room with no close
  delay, as before F75 (`sessionStorage["drop.mocks.closeDelayMs"] = "0"`, read in mock builds only). F75's own
  budgets set their delay. So the room's 0–10 s doesn't slow or break the room → result tests.
- Tests:
  - `lib/live.test.tsx` (D7);
  - `features/live/room.test.tsx` (D1, D4, D5);
  - `features/wait/wait-room.test.tsx` (unchanged behaviour);
  - `features/result/result.test.tsx` (D5, D6, D8);
  - `packages/api/src/queries/drops.test.ts`, `bids.test.ts` (D6);
  - `config/use-config.test.ts` if it exists (D5).
- `apps/miniapp/src/lib/live-writer.test.ts` (new): the writer's chunk failing to load (D11).
- `apps/miniapp/src/lib/read-log.ts` (new, first load: the switch) and `read-log-record.ts` (new, lazy chunk: the recorder
  and `window.__dropReadLog`); `read-log.test.ts` (D14 = R7).
- `apps/miniapp/src/lib/user-numbers.ts` (new): `writeUserNumbers` (D11). `apps/miniapp/src/lib/live.tsx` also: the
  store's `write` (a lazy import of it), `SOCKET_OWNED_READ.refetchOnMount` (D12), the 10 s cancel spread (D13), the
  read log's switch in `createMiniappLive` (D14).
- `apps/miniapp/src/features/live/use-bid.ts` also: a 201 writes its balance (D11).
- `packages/api/src/queries/drops.ts`, `bids.ts`, `join.ts` also: AWARDED final, `FINAL_GC_MS`, `final` for the bid log's
  pages and drop/me (D15); `packages/api/src/queries.test.ts` (the lifetimes table).
- `features/bid-log/bid-log-screen.tsx` also: `final` from its cached drop for its reads (D15).
- `docs/contract-requests/026-close-and-cancel-without-reads.md` (new): request 026 (D13).
- `e2e/api-calls-live.spec.ts` (new): the budgets (scope 5).
- `docs/tasks/F75/*`.

## Acceptance criteria → tests
| AC | test | how it proves it |
|---|---|---|
| 1 the start: 0 reads, 0 tickets | `e2e/api-calls-live.spec.ts` "(1) the start: waiting room → live room" | the waiting room settled, `started`, the room with its `you`: no API call at all (today: drop, wallet, drop/me) |
| 1 10 events in the room: 0 | `e2e/api-calls-live.spec.ts` "(2) 10 events in the room" | 6 others' bids, phase.soon, paused, resumed, a `you`: no call, lists included (D10) |
| 1 the close: ≤ 1 private + ≤ 1 public, after a delay | `e2e/api-calls-live.spec.ts` "(3) the close"; `room.test.tsx` "F75: after a close the room shows Ended for its delay, then the result" | GET /result 1, GET bids 1, nothing else (today: + drop); the delay with `Math.random` set and fake timers |
| 1 a result visited twice: ≤ 3 | `e2e/api-calls-live.spec.ts` "(4) a result visited twice, and its bid log" | first visit by code: by-code, result, latest bids; Home, 31 s, back: 0 (today: the result again); the bid log reads no result |
| 1 an ended drop reopened: 0 | `e2e/api-calls-live.spec.ts` "(5) the closed drop reopened"; `drops.test.ts`/`bids.test.ts` "kept for the session" | after (3)'s close, Home, 31 s, the result by its code: no call (today: drop, result); a 6-min unmount in a QueryClient keeps by-code, the latest bids, the drop and result the result page held |
| 2 money from a `you`, a bid/join answer or a read here | `room.test.tsx` "F75: no REST money before it is read here"; the existing F57 room and wait tests | a cached wallet/drop-me from before the page never shows; due REST reads go out and show once answered |
| 2 a refused bid reads REST; "too late" doesn't | `room.test.tsx` "F75: a refused bid makes REST due; too late doesn't" | MSW counts |
| 3 tonight's flow replayed | (1), (2), (3) in one run's figures in report.md | |
| D7 | `live.test.tsx` "F75: a closed drop's snapshot reads nothing" | no `refetch` beyond `closed` after `YOU_WAIT_MS` |
| D8 | `result.test.tsx` "F75: the pending poll is jittered and no faster than today" | fake timers: 3 s + jitter, then 10 s + jitter |
| 4 | the gate; `pnpm size` | `/drop/live` < 290 kB |

## Risks
- **Money (F57).** The room's REST fallback must never quote a cached answer from another page. D4 makes REST count
  only once answered here. The `you` and bid answers are unchanged. The result's money lines come from GET /result
  read on that page, as today (D1: no early money line). The money reviewer checks it.
- **Live.**
  - The room's exit delay must not keep a user who leaves: the timer is cleared on unmount.
  - It must not hold a cold open of an ended drop: it holds only after a running snapshot showed.
  - It must not stop "Too late." from showing first: the bid hold runs before the delay.
  - A cached SCHEDULED drop still reads on mount, so the room picks the right `sub` (D5).
  - A refused bid (fee changed) gets the server's numbers through REST (D4).
  - The live-clock reviewer checks these.
- **A cancel** still leaves at once, with the refetch spread over 0–10 s (0.6.0; D13).
- **Privacy and security:** nothing new is stored or logged.
- **Bundle:** `/drop/live` is 286.66 kB. The changes are a few conditions and one small hook, measured after the
  first code commit.
- **Accessibility:** none.

## Out of scope
- Home, the lists, Me, the wallet, config lifetimes, Home's live card for an ended drop (20:19:20's ticket), and the
  20:14:33 me/drops repeat: F75b, lane B (the PM is told).
- A partial result page rendered from `closed` (D1), or seeding "How it was won" from the socket (D2): each is a new
  state or copy for the owner.
- F62's log noting page changes: a follow-up.
- Phase 2's top-up (`flags.topup`): the room's wallet still reads at mount when it is on. Noted as a follow-up for
  phase 2.

## Sub-tasks
None. The lead offered a split (F75: start and events; F75c: the close and the result), but both halves change the
same files in one lane, so one task saves a merge and a final verify. If the diff passes ~1,500 lines, I split before
the review.
