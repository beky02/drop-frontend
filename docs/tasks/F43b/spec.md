---
id: F43b
title: "Connection loss on the other live screens: the waiting room, Detail, Home's cards and You're in"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # the PM, 30 Nov 2026: split from F43 at its plan (lead's estimate 5–6 h for all twelve scenarios)
depends_on: [F12f]
frames: ["V2Waiting", "V2Detail", "V2Home", "V2Joined"]
touches_money: false
touches_live: true
touches_ui: true # any state a scenario finds missing
touches_api: false
touches_security: false
owns:
  - e2e/connection-screens.spec.ts # new (F43 owns e2e/connection-room*.spec.ts)
  - e2e/{wait-room,detail,home}.ts # helpers only
  - apps/miniapp/src/features/{wait,drop,drops,join,my-drops}/** # a scenario's fix only, listed in plan.md
  - docs/tasks/F43b/**
---
# F43b — Connection loss on the other live screens

**Read first:** docs/tasks/F43/spec.md (the parent: scenarios 9–12 and the rules), `packages/live/src/client.ts`
(LIVE_TIMING), `apps/miniapp/src/lib/live.tsx`, `features/wait/wait-screen.tsx`, `features/drop/{drop-detail,
detail-stage}.tsx`, `features/drops/{live-clock,live-slots}.tsx`, `features/join/joined-screen.tsx`,
`features/my-drops/use-overdue.ts`, `e2e/live-socket.spec.ts`.

## Goal
The owner (30 Nov 2026): "we have to think every scenarios". F43 takes the live room (its scenarios 1–8); this task
takes the other screens that follow a drop live, so none shows a wrong state while cut off and each catches up from the
server's fresh answer.

## Scope — the scenarios (F43's 9–12; en and am where a screen shows, `checkScreen()` on new states)
9. **Waiting room:** the start time passes while cut off → the room once the status is LIVE; a start moved during the
   outage → the moved banner and the new time; the countdown at 0:00 with no connection shows nothing that claims the
   drop started.
10. **Detail:** the lobby goes stale → the clock dims; a start, pause or end during the outage → a fresh read on
    reconnect, and the bar follows it.
11. **Home and Drops cards:** each live clock freezes and dims, then resumes; the offline banner on `offline`; My drops'
    overdue rule uses the live clock only while the connection is live.
12. **You're in:** the drop starts during the outage → the room (or the waiting room) on reconnect.

Use the fake live server's existing controls (`drop()`, scripted events) and Playwright's `context.setOffline`. If a
scenario needs a new control in `e2e/fake-live-server.ts` or `packages/live/src/testing/**` (F43 owns both), tell the
PM rather than editing them; F43 adds it or it waits for F43's merge.

Out (do not build here): the live room (F43); an outbid alert on every screen (the owner: "Bell and room only");
the real-backend version (after B27c); speed work; `packages/live/src/client.ts`'s rules without the PM's word;
`packages/core-ts`; contract syncs; `apps/admin`.

## Acceptance criteria
1. One e2e test per scenario 9–12 (more where a scenario has several cases), each seen failing first where it guards a
   fix, the rest proven to fail when the rule it pins is broken (a note per test in `report.md`).
2. No screen shows a running clock, "started" or "ended" without the server's word in any scenario.
3. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: live-clock, quality, spec, design-match for any state that
   changed.

## Notes
- Size M (~2 h, the lead's estimate). Runs beside F43: no shared files (above).
