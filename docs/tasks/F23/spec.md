---
id: F23
title: "Contract 0.13.0: sync and the breaking changes"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F22, F20e] # F20f dropped (the owner, 26 Nov 2026)
lane: B
backend: [B17] # 0.13.0 on drop-backend main; B21 (lobby, tickets) and B20 (live joins) to run it live
owns: [contracts/** (pnpm contract:sync only), packages/api/src/schema.d.ts, packages/live/src/ws-types.ts,
  packages/api/src/implemented.gen.ts, packages/api/src/implemented.ts, packages/api/src/implemented.test.ts,
  packages/api/src/client.ts, packages/api/src/client.test.ts, packages/api/src/problem.ts,
  packages/api/src/problem.test.ts, packages/api/src/mocks/** (changed and new operations, each in its area),
  packages/live/**, packages/core-ts/src/clock.ts, packages/core-ts/src/clock.test.ts, e2e/fake-live-server.ts,
  e2e/fake-live-server.test.ts, e2e/live-room.ts, e2e/live-room.spec.ts, e2e/live-demo.ts, e2e/live-demo.spec.ts,
  e2e/live-socket.spec.ts, e2e/wait-room.ts, e2e/wait-room.spec.ts, apps/miniapp/src/lib/live.tsx,
  apps/miniapp/src/lib/live.test.tsx, apps/miniapp/src/lib/live-demo/**, apps/miniapp/src/features/live/**,
  apps/miniapp/src/features/wait/**, "docs/contract-requests/*.md: the status line only"]
frames: [] # no new design: today's room shows the lobby where it showed the spectator view
touches_money: true # the join's meaning: JOIN_CLOSED no longer covers "started", MSW takes live joins
touches_live: true # lobby, lifecycle-only subs, postponed, paused, pings, the optional clamp
touches_ui: false # the V1 lobby state is interim, with today's strings (F28 builds the V2 one)
touches_api: true # the sync, the x-implemented gate, MSW for 14 new operations
touches_security: false
---
# F23 — Contract 0.13.0: sync and the breaking changes

**Design frames:** none  
**Depends on:** F22 (areas, `implemented.gen.ts`), F20c, F20e, F20f (`checkScreen()`, the live-room, wait-room and
live-demo area specs this task edits, and F20f's motion checks in `live-room.spec.ts`; lane B runs F22 → F20c → F20e →
F20f → F23); drop-backend B17 merged (0.13.0 on its main)  
**Read first:** CLAUDE.md rules 2–5, docs/v2/backend-discussion.md §1–§2, `../drop-backend/docs/v2-joint-plan.md` §4
and Appendix A3–A6, `../drop-backend/contracts/CHANGELOG.md` 0.13.0 (Frontend notes, the field → task list), `contracts/ws-events.schema.json`'s root
description (lobby, lifecycle-only subs, the gap rule), docs/contract-requests/005 and 019, docs/tdd.md §6.3 and §9,
`packages/live/src/{client,drop-state,view,react}.ts`, `packages/live/src/testing/*`, `e2e/fake-live-server.ts`,
`apps/miniapp/src/lib/live-demo/sim.ts`, `apps/miniapp/src/features/live/room-state.ts`,
`apps/miniapp/src/features/wait/wait-screen.tsx`, `packages/core-ts/src/clock.ts`.

## Goal
The app speaks 0.13.0: the fake server (MSW, fake-live, the sim) answers the new shapes, the live client follows the
new socket rules, and live mode never asks the real server for something it hasn't built. Today's V1 screens keep
working on top, so V2 screens can be built against the new contract from here on.

## Scope
- **Sync:** `pnpm contract:sync` from drop-backend main (pre-approved by the owner), in its own commit
  `contracts: sync 0.13.0`: `contracts/`, `schema.d.ts`, `ws-types.ts`, `implemented.gen.ts`. The status line of each
  contract request whose shape 0.13.0 carries becomes `synced`, its comment naming the backend task that builds it.
- **The gate, live mode only** (`packages/api/src/implemented.ts` over `implemented.gen.ts`; mock mode builds
  everything): `isImplemented(key)` for screens; an openapi-fetch middleware refuses, before sending, any marked
  operation, request field, query parameter or enum value with the typed `NOT_AVAILABLE_YET` client error
  (`problem.ts`). A marked response field is optional in the types; whoever reads one keeps a fallback.
- **MSW (in each area):** an `OPERATIONS` row and a contract-valid handler for each of the 14 new user operations
  (screen tasks make them stateful); `POST /live/ticket` answers 401 without a session; the join is accepted while
  LIVE before `deadlineAt` and refused while PAUSED (JOIN_CLOSED no longer means "started"); `GET /drops/{id}/bids`
  answers 401 / 403 NOT_REGISTERED while LIVE or PAUSED to a non-player; new error codes in the scenarios.
- **Live client (`packages/live`):**
  - No session, no ticket: the client doesn't connect and `stopped` is `noSession` until a session exists.
  - An unregistered `sub` to a LIVE or PAUSED drop: `lobby`, then `lobby.tick`, folded into `LiveDrop.lobby`
    (status, deadlineAt, pausedAt, phase, nextPhaseAt, registeredCount, bidCount, joinOpen) with `mode: "lobby"`.
    The gap rule applies to room subs only. After a join, `resync()` gives the room.
  - SCHEDULED and not registered: lifecycle messages only, and no snapshot ever answers that `sub`. The follower
    says so (`useLiveDrop(id, { lifecycleOnly: true })`, from REST: SCHEDULED and not registered), so the client
    arms no snapshot wait for it (else the 5 s wait replaces the socket in a loop) and judges the socket by its pongs.
  - `postponed` carries `startAt` and `postponedFromStartAt`: the drop stays SCHEDULED with the new start and nothing
    ends (`END_STATUSES` loses POSTPONED). `paused` carries `pausedAt` and `remainingMs`: the frozen clock reads
    `remainingMs`. Times have milliseconds.
  - Pings every 2 s while the page is visible and a followed drop is LIVE or PAUSED, every 5 s otherwise; two pings in
    a row without a pong = dead (socket replaced). At 2 s, `stale` stays TDD §9's 3 s rule.
  - `you.maxBids` in the view (fallback: the ladder's length).
- **Optional fields:** `maxDurationS` may be null: core-ts `newDeadline` takes it as optional and clamps only when it
  is a number (no golden change; removal is F37). The fake server plays the V2 rule already: MSW's
  `deadlineAfterBid` (today its own inline clamp, `mocks/store.ts`) calls `newDeadline` without it, and so does the
  sim, so F37 touches no caller. `phases[].kind` is optional until B26: nothing keys on it yet.
- **Fake-live and the sim:** `samples.ts` builds `lobby`, `lobby.tick`, the new `paused` and `postponed`; the demo
  room `spectator` becomes `lobby`; `fake-live-server.ts` validates them against the new schema; `sim.ts` sends an
  unregistered page the lobby and ticks (≤ 1/s, on change), lifecycle only before the start, the room after a join.
- **Today's screens:** the live room's `spectator` state becomes `lobby` (clock, phase, `live.liveSub` and
  `live.bidsLabel`; the `live.spectator` line goes, as joining is no longer closed); the waiting room's "socket says
  spectator while REST says joined" re-sub reads the lobby or lifecycle mode. Detail's G5 and "Watch live" stay as
  today until F27. No new copy.
- **Tests:** about 17 files test the live spectator. Tests of removed behaviour (spectator room, postponed as an end,
  POSTPONED produced) are deleted; tests whose meaning changed are rewritten. HTTP `asSpectator` reads stay.
- **`useDropId()` in the V1 waiting room and live room:** F21 moves every other drop page onto it, but leaves
  `features/wait` and `features/live` to this task (it edits them in the other lane). Here they read their drop
  through `useDropId()` too, once F21 has merged (merge `main` in first). If F21 hasn't merged when this task's plan
  starts, the plan gate keeps the one-line `get("id")` and leaves a BACKLOG row for F28/F29.

Out (do not build here):
- Any V2 screen; `/config`, by-code, the new fixture fields and the join's tick (F25); removing the hard stop (F37).
- Joining from the V1 live room (F27, F28).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. The sync commit is alone and `pnpm contract:sync --check` is clean; `contract.test.ts` covers every user operation
   (14 more than 0.12.1), and every handler answer passes Ajv.
2. `implemented.test.ts`: in live mode a marked operation, body field, query parameter and enum value are each refused
   with `NOT_AVAILABLE_YET` and never reach `fetch`; in mock mode all four are sent.
3. `packages/live` tests: lobby then ticks fold into `lobby`; a lifecycle seq ahead of a lobby is not a gap but is one
   on a room sub; a lifecycle-only sub never replaces its socket in 30 s of fake time; `postponed` moves the start and
   ends nothing; a paused clock reads `remainingMs`; the 2 s / 5 s cadence and the two-missed-pongs rule; no ticket
   without a session.
4. `clock.test.ts`: `newDeadline` with `maxDurationS: null` never clamps; with a number, every golden row passes as
   before.
5. ~~e2e: today's live room shows the lobby…~~ → [F23a](../F23a/spec.md) AC 1 (split at the plan gate, 26 Nov 2026).
   Here: today's e2e (live room, waiting room, demo panel, sim) still passes on F23's client and MSW.
6. The list of deleted and rewritten test files, each with one line on why, is in report.md.
7. `pnpm verify` passes.

## Split (the plan gate, 26 Nov 2026)
The diff passed ~1,500 lines and the plan ~4 h (the owner's speed-up line), so the Notes' split applies, moved one
step: F23 keeps the sync, the gate, MSW, `packages/live`'s client rules and core-ts; [F23a](../F23a/spec.md) takes the
fake live server, the sim, the demo rooms, today's live room and waiting room, and their e2e (AC 5). Main stays green:
today's fakes (and the real server before B21) still send everyone a snapshot, which F23's client reads as before.

## Notes
- If the diff passes about 1,500 lines, the plan gate splits the live part (`packages/live`, fake-live, sim, today's
  rooms) into F23a, lane A after F24; the sync, the gate and MSW stay here.
- 0.13.0 isn't final: drop-backend's B17 is in progress on `task/B17` (its WS file had no marks yet on 25 Nov). Start
  from what its main has when this task begins; a shape that differs from Appendix A goes in plan.md.
- The contract gives a lifecycle-only `sub` no answer at all; if `lifecycleOnly` proves fragile, a contract request for
  an acknowledgement goes to drop-backend (`/contract-request`).
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md.
