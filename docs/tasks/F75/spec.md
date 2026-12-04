---
id: F75
title: "API calls at 10,000 players, part 1 (live): no REST read per live event, none at the start, at most one jittered read at the close, an ended drop read once — from the 4 Dec staging run"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # the owner asked for it after the 4 Dec staging run (the PM, 4 Dec 2026)
depends_on: [F62]
frames: []
touches_money: true # the wallet and drop/me reads behind money copy (F57's "read here" rule must still hold)
touches_live: true # what a lifecycle event or a live slot re-reads or opens
touches_ui: false # nothing a user sees changes
touches_api: true
touches_security: false
owns:
  - docs/tasks/F75/**
  - apps/miniapp/src/config/use-config.ts # `{ readOnMount: false }` only (agreed with lane B)
  - apps/miniapp/src/features/bid-log/bid-log-screen.tsx # the result key, one line; R8's `final` (F75's plan D15)
  - apps/miniapp/src/lib/live.tsx # what an event re-reads
  - apps/miniapp/src/lib/user-numbers.ts # new: R1's one writer (moved out of live.tsx for size, plan D11)
  - apps/miniapp/src/lib/live-writer.test.ts # new: the writer's chunk failing to load
  - apps/miniapp/src/lib/read-log.ts # new: R7's switch
  - apps/miniapp/src/lib/read-log-record.ts # new: R7's recorder (lazy)
  - apps/miniapp/src/lib/read-log.test.ts # new
  - packages/api/src/queries.test.ts # the lifetimes table (R8)
  - e2e/fixtures.ts # one init script: no close delay outside F75's budgets (plan D1)
  - docs/contract-requests/026-close-and-cancel-without-reads.md # new: R3
  - apps/miniapp/src/features/live/**
  - apps/miniapp/src/features/wait/**
  - apps/miniapp/src/features/result/**
  - packages/api/src/queries/drops.ts # the drop and result lifetimes
  - packages/api/src/queries/bids.ts # the latest bids
  - packages/api/src/queries/join.ts # drop/me
  - e2e/api-calls-live.spec.ts # new: the live flows' budgets
  - "not F75b's: Home, the lists, me, wallet, config (lane B)"
---
# F75 — API calls at 10,000 players, part 1: the live drop

**Why (the owner, 4 Dec 2026):** "we have to really optimize the api calls, what if we have 10k user who are joining the
live bidding". Every read the client makes at a shared moment (a drop going live, a close) is made by every player at
the same second. Tonight's profile at 10,000 players in one drop: **~50,000 reads in the second the drop goes live**
(drop, config, wallet, drop/me, me), **~50,000 at the close** (result, drop, me, latest bids, config), plus the result
page's polling while a result is pending (two reads every 3 s each: ~6,700 a second), and ~470 a second in between.
Bids are needed; these reads mostly aren't: the socket already carries the room (snapshot, bids, `you` with
`balanceSantim` and `spentSantim`, lifecycle messages with their fields, `closed` with `winnerHandle`).
Part 2, [F75b](../F75b/spec.md) (lane B), takes Home, the lists, navigation and the private reads' lifetimes.


**Read first:** the owner's rules in BACKLOG and memory: API calls only when needed (2 Dec: a lifetime on every read, one
refresh per event) and server numbers, not re-reads (3 Dec: show the bid and join answers' and the socket `you`'s numbers;
re-read only without one). F57's "read here" rule (`apps/miniapp/src/lib/use-read-here.ts`): money copy quotes an answer
read since its page opened, and a `you` or bid answer counts as one. `e2e/api-calls.spec.ts` (today's call budgets).

## What the run showed
On 4 Dec 2026 (19:58–20:20Z, Vercel staging, one signed-in player, page visible), the tab joined the Galaxy A20
(DR-6ZJXH) and the Galaxy A17 (DR-QHTV0), bid 10 times in each, and looked at Home and both results. It made **78 API
calls**, all 2xx: 20 bids (needed), 4 tickets and **58 reads**. The reads by moment, with what looks avoidable:

| moment | reads | what was read | looks avoidable |
|---|---|---|---|
| waiting room → live room (20:05:00) | 5 + 1 refresh | drop, config, wallet, drop/me, me | wallet and drop/me: the snapshot and `you` (`balanceSantim`, `spentSantim`) arrive right after |
| room → lists → the other room (20:09:23–20:10:11, 48 s) | 15 | wallet ×4 (two 0.3 s apart), me/drops ×2 and drops?status ×2 within 6 s, me, winners, by-code, drop, drop/me, config | ~6: the repeats inside one minute |
| sitting in the A17 room, no navigation (20:14:30 and 20:14:46) | 10 | wallet ×2, me ×2, me/drops ×2, drops?status ×2, drop, drop/me | all of it, unless the plan finds a reason: **not a pause or resume** (drop-backend: the A17 closed at its last bid + 300 s to the millisecond); the A20, left at 20:09:31, had closed at 20:13:03 (87 s before); no visibility or network change in the live log. The cause is unknown: find it |
| the drop ends (20:18:29) | 5 | result, drop, me, latest bids, config | ~0 |
| Home, then each result twice (20:19:20–20:19:48, 28 s) | 15 + 1 ticket | result ×4, latest bids ×4 (lifetime: forever), by-code ×2, drop/me ×2, drops?status ×2, me/drops, wallet, winners | ~9, and Home's ticket: a live card opened a socket for the drop that had ended 50 s before and closed it 0.5 s later |

Config was read 4 times (each past its 5 min lifetime): within the rules, listed for the plan to judge.

## Scope
1. **The room makes no REST read per live event.** Bids (POST) only. A snapshot, a `you`, a bid or a lifecycle message
   updates the cache from its own fields (F71) and re-reads nothing; `refetchUserState` (`lib/live.tsx`) loses the
   "snapshot"/"ended" re-reads of wallet and drop/me wherever a `you` or the event carries the number.
2. **No read at the start.** The waiting room's socket carries the drop into the room (one socket, seen on staging); the
   room's mount uses the snapshot and `you`, not drop, wallet, drop/me or me.
3. **At most one read per player at the close, spread out.** The result renders from `closed` (status, `winnerHandle`)
   and the cache at once; the one read it still needs (GET /result's own part) waits a random 0–10 s. An ended drop's
   drop, result and latest bids are read once per session (find why tonight's `latestBidsQuery`, `staleTime: Infinity`,
   was read 4 times in 25 s, and why each result visit read again 3–5 s after landing). A pending result's polling is
   jittered and no faster than today.
4. **Find the 20:14:30 and 20:14:46 bursts** (10 reads while sitting in a room with nothing on the socket; see the
   evidence) and remove their cause if it's here; if it's in F75b's files, hand it to lane B.
5. `e2e/api-calls-live.spec.ts`: per-flow budgets, each red on today's code: the start (0 reads), 10 events in the room
   (0), the close (≤ 1 private + ≤ 1 token-less, after a delay), a result visited twice (≤ 3 in all), an ended drop reopened (0).
6. Out: Home, the lists, me, wallet, config lifetimes (F75b). No contract change; if the close needs a field the socket
   doesn't carry (e.g. the player's own part), write it up with `/contract-request` and keep the one jittered read.

## From the architecture review (4 Dec 2026, `architecture-review.md`): binding on this task
- **R1. Write the numbers, don't mark stale** (review §4.1). A `you` or a bid 201 writes wallet and drop/me into the cache
  (`setQueryData`, whole server values, the newest wins: a read requested before the last write must not overwrite it;
  write only into a wallet the cache already holds; never balance minus fee). Lifecycle facts are written without the
  stale mark. The close leaves `/me` alone. **One writer** (`apps/miniapp/src/lib/user-numbers.ts`, `writeUserNumbers`: kept out of `lib/live.tsx` so `/drop` stays under its gate); F75b calls it. F57's "read here" holds
  because a write counts as an answer since the page opened.
- **R2. Screens in the live flow read only when nothing is cached** (§4.2): `SOCKET_OWNED_READ` gets `refetchOnMount`
  "only without data"; the room's `/me` and config use it (`use-room-user.ts:44`, `room-screen.tsx:370`).
- **R3. Request 026, widened** (§4.3): `closed` carries the result's public fields (winningBid, bidderCount,
  winnerBidsUsed, winnerSpentSantim, winnerPhoneMask, endedAt); a final private `you` after the close carries `mine` and
  `refundedSantim`; `cancelled` gets a final `you` too. Until it lands: the one jittered read at the close, and a cancel's
  drop/me and wallet reads spread over 10 s.
- **R7. A read log, `?readlog=1`** (§4.7), beside F62's live log and off by default: each fetch's key, how many screens hold
  it, and what started it. Lazy-loaded like F62's accessor, so `/drop/live`'s first load doesn't grow.
- **R8. Final data is read once per session** (review §5, the PM's decision of 5 Dec): once a drop is final, its drop,
  result, latest bids, bid log pages and drop/me get `staleTime: Infinity` and `gcTime` 60 min, are never re-read on mount,
  focus or reconnect, and no event invalidates them. The result screen's polling while a claim or delivery is pending
  stays. A budget: an ended drop reopened in the same session makes 0 reads, even after 10 min.
- Not here: the socket's lifetime (F76) and the reads outside the live flow (F75b).

## Acceptance criteria
1. The budgets in 5 hold, each proven red then green.
2. Every money number on screen still comes from an answer read since its page opened, a bid or join answer, or a `you`
   (F57; money-reviewer).
3. Tonight's live flow replayed: no read at the start, none per event, and at each close ≤ 1 private read (GET /result) + ≤ 1
   token-less read (the lost view's latest bids), both after the random 0–10 s delay (the PM accepted D1 and D2, 5 Dec
   2026); 0 once request 026 lands.
4. `pnpm verify` green; the smoke (API, live, money); `/drop/live` stays under 290 kB.

## Notes
- Size M–L (~4 h). Reviewers: spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer.
- The raw timeline (times, paths, durations) and the live log are in `staging-run-2026-12-04.txt` next to this spec.
  Re-measure with the same tool:
  `performance.getEntriesByType('resource')` filtered to the API host, after `performance.setResourceTimingBufferSize(5000)`.
