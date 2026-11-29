---
id: F25b
title: "Drops paging, the bid log's order, the sim's five phases and postpone"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F25]
lane: B # split from F25 at its plan gate (27 Nov 2026): F25 → F25a → F25b
backend: [B19, B25, B26]
owns: [packages/api/src/queries/drops.ts (the `GET /drops` list's paging), packages/api/src/queries/drops.test.ts,
  "packages/api/src/mocks/areas/{drops,bids}/**", "packages/api/package.json (the core-ts workspace dependency), pnpm-lock.yaml",
  "apps/miniapp/src/lib/live-demo/{sim.ts,sim.test.ts,panel.tsx,panel.test.tsx}",
  "the fake live drop's phases only: packages/live/src/testing/samples.ts, apps/miniapp/src/lib/live-demo/align.ts",
  "apps/miniapp/src/features/help/{help-screen.tsx,use-report-drop.ts,help.test.tsx}", "packages/i18n/src/messages/help/*",
  "docs/tasks/F25b/**", "docs/tasks/F25a/spec.md (superseded)"] # PHASE_KEYS and the wait-room e2e are on main (plan D1)
frames: []
touches_money: true # Help quotes a drop's max spend (the owner, 29 Nov 2026)
touches_live: true # the sim's five phases with LAST, the postponed drop
touches_ui: false
touches_api: true
touches_security: false
---
# F25b — drops paging, the bid log's order, the sim's five phases and postpone

**Depends on:** F25 (the five-phase fixtures, today's phase components accepting a fifth)  
**Read first:** docs/tasks/F25/spec.md (the parent: its "GET /drops paging", "The bid log" and "The sim" bullets),
ADR-F12, contracts `GET /drops`, `GET /drops/{dropId}/bids`.

## Scope
The parent's three bullets, unchanged: `GET /drops` paging (the list query reads every page; MSW pages of 20; a cursor
from another status → 422), the bid log (`order=asc|desc`, `beforeSeq` with desc, `afterSeq` with asc; mixing →
422), and the sim (fast mode's five phases with kinds, resets ≥ 10 s and never increasing, the last a LAST at 0:10; a
"Postpone" step keeps the drop SCHEDULED, moves its start, sets `postponedFromStartAt`, sends WS `postponed` with the
new `startAt`).

## Acceptance criteria
Rewritten at the plan (29 Nov 2026, the lead's scope): the bid log's order and the postponed waiting room's e2e are on
main (plan D1).
1. `GET /drops` paging: the list query reads every page (> 20 drops, no item twice); a cursor from another status is
   422 (the mock).
2. `sim.test.ts`: the fast drop runs through five phases to LAST (resets never increasing, ≥ 10 s, LAST 0:10) and ends
   on the clock with no hard stop; Postpone keeps it SCHEDULED, moves its start, sets `postponedFromStartAt` and sends
   WS `postponed` with the new `startAt`.
3. The fake live drop has the fifth phase (LAST 0:10 from 3600 s); the bids mock's deadline comes from core-ts
   `newDeadline`, with a test past 3600 s.
4. `help.test.tsx`: from a drop the first answer quotes that drop's figures, else the default drop's; the demo-money
   answer names the chip ("My balance or a payment") in en and am.
5. `pnpm verify` passes. F25a is marked superseded with the evidence.

## From F25's review (27 Nov 2026)
- **One five-phase Galaxy everywhere (live-clock L4):** F25 gave the REST fixture five phases (LAST 0:10 from 60 min)
  and no hard stop, but the fake live server's `liveStory` (`packages/live/src/testing/samples.ts`) and the demo's
  `alignMock` (`live-demo/align.ts`) still use four, and the bids mock's `deadlineAfterBid`
  (`mocks/areas/bids/store.ts`) computes the reset itself. Past 60 min of fixture time (about 20 min into a dev
  session) the 201's deadline and the socket's disagree. Move the fake drop to the five phases and make
  `deadlineAfterBid` call core-ts `newDeadline` (`maxDurationS: null`), with a test past 3600 s.
- **The fifth phase's banner (live-clock L2):** the live room keeps its own four `PHASE_KEYS`
  (`live-room-screen.tsx`), so a `phase.soon` for index 4 shows no banner. Read the names from `@drop/ui`'s
  `PHASE_NAMES` (a fifth reads as Final, F25 D4), with a `live-room.test.tsx` case.

