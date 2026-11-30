---
id: F43b
title: "Connection-loss scenarios on the other live screens: the waiting room, Detail, Home's and Drops' cards, You're in"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: free # split from F43 at its plan (30 Nov 2026); either lane, the PM picks
depends_on: [F43]
frames: ["V2Waiting", "V2Detail", "V2Home"]
touches_money: false
touches_live: true
touches_ui: true # any state a scenario finds missing
touches_api: false
touches_security: false
owns:
  - e2e/connection-screens.spec.ts # new
  - e2e/{wait-room,detail,my-drops}.ts # helpers only
  - apps/miniapp/src/features/{wait,drop,drops,join,my-drops}/** # a scenario's fix only, listed in plan.md
  - docs/tasks/F43b/**
---
# F43b — Connection-loss scenarios on the other live screens

**Design frames:** V2Waiting, V2Detail, V2Home
**Depends on:** F43 (the room's scenarios, the e2e patterns and any fake-server control it adds)
**Read first:** docs/tasks/F43/spec.md (the parent: the scenarios, the rules, what's out), F43's plan and report;
`packages/live/src/client.ts` (LIVE_TIMING), `features/wait/wait-screen.tsx`, `features/drop/drop-detail.tsx` and
`detail-stage.tsx`, `features/drops/live-clock.tsx` and `live-slots.tsx`, `features/join/joined-screen.tsx`.

## Goal
F43's scenarios 9–12, split at its plan by the PM's rule (past ~4 h). Each live screen other than the room keeps no
wrong state while cut off and catches up from the server's fresh answer, proven end to end on the fake live server.

## Scope
9. **The waiting room:** the start time passes while cut off → the room once the status is LIVE. A start moved during
   the outage → the moved banner and the new time.
10. **Detail:** the lobby goes stale → the clock dims. A start, pause or end during the outage → a fresh read on
    reconnect.
11. **Home and Drops cards:** each live clock freezes and dims, then resumes; the offline banner.
12. **You're in:** the drop starts during the outage → the room (or the waiting room) on reconnect.

Each scenario that finds a real bug gets its fix in the owning screen, proven red then green, listed in `plan.md`.

Out (do not build here): what F43 leaves out (an outbid alert on every screen; the real-backend version after B27c;
speed work; `client.ts`'s timings and rules without the PM's word), and the room's scenarios (F43).

## Acceptance criteria
1. One e2e test per scenario 9–12, each seen failing first where it guards a fix, the rest proven to fail when the
   rule it pins is broken (a note per test in `report.md`).
2. No screen shows a running clock, "ended" or a start without the server's word in any scenario.
3. `pnpm verify` green; no BLOCKER or MAJOR open.

## Notes
- Split from F43 at its plan (30 Nov 2026): the lead sized F43 at ~5–6 h; F43 keeps scenarios 1–8 and the Retry fix.
- At the plan: "whether B1 shows a lost socket" (BACKLOG, F07a Q6, a design row) is the owner's call.
