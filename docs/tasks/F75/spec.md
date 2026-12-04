---
id: F75
title: "API calls from the 4 Dec staging run: cut the re-reads a real session made (58 reads in 21 min for one player in two drops) without losing a fresh money number"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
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
  - packages/api/src/queries/** # lifetimes and keys
  - apps/miniapp/src/lib/live.tsx # what an event invalidates
  - apps/miniapp/src/features/result/** # the result page's reads
  - apps/miniapp/src/features/drops/live-slots.tsx # Home's live card ticket
  - apps/miniapp/src/features/wait/**
  - apps/miniapp/src/features/live/**
  - apps/miniapp/src/features/home/**
  - e2e/api-calls.spec.ts # the call budget per flow
---
# F75 — API calls from the 4 Dec staging run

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
1. Find the cause of each avoidable read above, from the code and a local replay of the same flow (mock build or
   drop-backend locally). Write the cause per row in `plan.md`. Known so far: `latestBidsQuery` has `staleTime: Infinity`,
   yet it was read 4 times in 25 s, so something invalidates it or its key differs; the result page's second read set came
   3–5 s after landing.
2. Fix each with the smallest change:
   - a lifecycle event patches what it carries (F71) and re-reads only what it can't carry;
   - an ended drop's reads (result, latest bids, drop) are read once;
   - repeats inside one navigation are shared, not refetched;
   - the room uses `you`'s balance rather than a wallet re-read (F57's "read here" still holds: a `you` is an answer);
   - Home's live card doesn't take a ticket for a drop the cache or an event already knows has ended.
3. `e2e/api-calls.spec.ts`: a budget per flow for the run's flows (start of a drop, leave and come back, a pause and
   resume, the end, Home and the result twice), each red on today's code.
4. Out: changing what any screen shows. No contract change; if one would help, write it up with `/contract-request`.

## Acceptance criteria
1. Each avoidable row is fixed (its budget test red then green) or explained in `report.md` with the reason it stays.
2. The same flow replayed makes **at most ~35 reads** (from 58), with no extra tickets.
3. Every money number on screen still comes from an answer read since its page opened, a bid or join answer, or a `you`
   (F57; money-reviewer).
4. `pnpm verify` green; the smoke (it touches API, live and money); `/drop/live` stays under 290 kB.

## Notes
- Size M (~3 h). Reviewers: spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer.
- The raw timeline (times, paths, durations) and the live log are in `staging-run-2026-12-04.txt` next to this spec.
  Re-measure with the same tool:
  `performance.getEntriesByType('resource')` filtered to the API host, after `performance.setResourceTimingBufferSize(5000)`.
