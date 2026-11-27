---
id: F23a
title: "Contract 0.13: the lobby in today's rooms, the fake live server and the sim"
status: in_progress # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F23]
lane: B # split from F23 at its plan gate (26 Nov 2026): F23 → F23a → F25
backend: [B21] # what the fakes play before drop-backend serves it
owns: [packages/live/src/testing/**, e2e/fake-live-server.ts, e2e/fake-live-server.test.ts, e2e/live-room.ts,
  e2e/live-room.spec.ts, e2e/live-demo.ts, e2e/live-demo.spec.ts, e2e/live-socket.spec.ts, e2e/wait-room.ts,
  e2e/wait-room.spec.ts, apps/miniapp/src/lib/live-demo/**, apps/miniapp/src/features/live/**,
  apps/miniapp/src/features/wait/**, "docs/tasks/F23a/**"]
frames: [] # no new design: today's room shows the lobby where it showed the spectator view
touches_money: false
touches_live: true # the fakes' socket rules, the room's lobby state, the waiting room's re-sub
touches_ui: false # the V1 lobby state is interim, with today's strings (F28 builds the V2 one)
touches_api: true # fake-live validates the new messages
touches_security: false
---
# F23a — the lobby in today's rooms, the fake live server and the sim

**Design frames:** none  
**Depends on:** F23 (contract 0.13.2 synced; `packages/live` follows the lobby, lifecycle-only subs, a moved start,
`remainingMs`, the 2 s / 5 s pings; MSW: no ticket without a session, joins while LIVE, the bid log for players)  
**Read first:** docs/tasks/F23/spec.md (the parent's Scope, its plan D2 and report), ADR-F12 (proposed),
`contracts/ws-events.schema.json`'s root description, `packages/live/src/{client,drop-state,view}.ts` as F23 left them,
`e2e/fake-live-server.ts`, `apps/miniapp/src/lib/live-demo/sim.ts`, `apps/miniapp/src/features/live/room-state.ts`,
`apps/miniapp/src/features/wait/wait-screen.tsx`.

## Goal
The fakes play 0.13's socket rules (no spectator room: a non-player gets the lobby), and today's V1 rooms read them:
the live room shows the lobby where it showed the spectator view, the waiting room's re-sub reads the lobby or
lifecycle mode. Split from F23 at its plan gate (the diff passed ~1,500 lines and the plan ~4 h, the owner's line);
until F23a lands, today's fakes and today's real server (before B21) still send everyone a snapshot, which F23's
client reads as before.

## Scope
- **Fake-live and the sim:** `fake-live-server.ts` answers a non-player's `sub` to a LIVE or PAUSED drop with `lobby`
  then `lobby.tick` (≤ 1/s, on change), to a SCHEDULED one with nothing but lifecycle messages, and validates them
  against the 0.13 schema; `sim.ts` does the same for an unregistered page and gives the room after a join; the demo
  room `spectator` becomes `lobby` (DEMO_ROOMS, the panel, `e2e/live-demo.*`).
- **Today's live room:** the `spectator` state becomes `lobby` (clock and phase from `LiveDrop.lobby`,
  `live.liveSub` and `live.bidsLabel`; the `live.spectator` line goes, as joining is no longer closed). No new copy.
- **Today's waiting room:** the "socket says spectator while REST says joined" re-sub reads the lobby or lifecycle
  mode (`LiveDrop.mode`); a V2 postpone (ADR-F12) shows the new start's countdown with today's strings.
- **`useDropId()`** in the V1 waiting room and live room: F21c is on main (`f73ad34`), so it moves here.
- **`lifecycleOnly` from REST** (F23 review S2): the V1 waiting room and live room pass `useLiveDrop(id, {
  lifecycleOnly })` when REST says SCHEDULED and not registered, else F23a's fakes (no answer to that `sub`) and B21
  would loop the 5 s snapshot wait.
- **`stopped: "noSession"`** (F23 review Q2): both rooms show a state for it (signed out or a failed sign-in) with a
  retry that starts the session's sign-in; today the room maps any `stopped` to stale and the waiting room to
  connecting.
- **Tests:** tests of the spectator room are rewritten for the lobby or deleted (report.md lists each with why).

Out (do not build here):
- Any V2 screen; joining from the V1 room (F27/F28); `/config` (F25).

## Acceptance criteria
1. e2e: today's live room shows the lobby for a non-player (`live-lobby` in `live-room.spec.ts`, `checkScreen()` en
   and am, replacing `live-spectator`); the waiting room, the demo panel's rooms and the sim run on the new shapes
   (`live-room.spec.ts`, `wait-room.spec.ts`, `live-demo.spec.ts`).
2. `fake-live-server.test.ts`: a non-player's `sub` gets `lobby` (LIVE/PAUSED) or nothing (SCHEDULED); every message
   passes the 0.13 schema.
3. The list of deleted and rewritten test files, each with one line on why, is in report.md.
4. `pnpm verify` passes.
