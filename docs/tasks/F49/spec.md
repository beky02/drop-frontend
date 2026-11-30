---
id: F49
title: "Connection loss on drop-backend: F43's other scenarios on the real server (4409, offline before the first snapshot, Home's and Drops' live cards)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # the PM, 30 Nov 2026 (integration first; F44's follow-up)
depends_on: [F44, F43c]
frames: ["V2Live", "V2Home", "States"]
touches_money: false
touches_live: true
touches_ui: false
touches_api: true
touches_security: true # the dev CA stays the smoke's only
owns:
  - e2e/live-backend.smoke.ts # new steps only, after F47b merges (both edit the smoke: wait for it)
  - e2e/smoke-*.ts # helpers
  - docs/tasks/F49/**
---
# F49 — Connection loss on drop-backend

**Read first:** docs/tasks/F44/report.md (the room over wss in the smoke; the reconnect cut through a pass-through route,
since Chromium's offline emulation doesn't close an open WebSocket), docs/tasks/F43/report.md and F43c's (the scenarios
on the fake live server), `e2e/connection-{room,screens}.spec.ts`.

## Goal
Integration first (the owner, 30 Nov 2026). F44 proved the room's reconnect on drop-backend; F43, F43b and F43c proved
every connection-loss scenario on the fake live server only. Prove the ones the real server can show differently:
- **4409:** the user opens more connections than the gateway allows (5 per user): the oldest closes with 4409, the
  room shows its replaced screen and doesn't reconnect by itself; Try again reloads.
- **Offline before the first snapshot:** the room's offline screen; back online, the real snapshot opens the room.
- **Home's and Drops' live cards:** the lobby clocks from the real gateway freeze and dim when cut, then resume.
- **The drop ending during an outage:** cut the socket near the close; back online, the result page (never "ended"
  claimed while cut off).

## Scope
The steps above in the real-backend smoke (`DEV_TLS=1`, `make seed-drop`, fresh numbers), each seen failing first by
breaking the rule it pins. Real server, real tickets, real snapshots; the cut itself is the test's (as F44's). If the
gateway's limit or close codes differ from the contract, a contract note through the PM, not a workaround.

Out: app code (a bug found here is a finding with steps, fixed in its own task); speed work; contract syncs.

## Acceptance criteria
1. Each scenario passes on drop-backend, seen failing first.
2. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: live-clock, security, quality, spec.

## Notes
- Size M (~1.5 h). Starts its smoke edits after F47b merges (lane A edits the smoke now).
