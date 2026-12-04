---
id: F71
title: "Sync 0.13.38 (B31a, request 025): a drop's shared copies end about a second after a change; a lifecycle event's own fields win over a re-read"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F66b, before F62 (the PM, 4 Dec 2026)
depends_on: [F66b]
backend: [B31a]
frames: []
touches_money: false
touches_live: true # the cached drop on a lifecycle event
touches_ui: false
touches_api: true
touches_security: false
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/live/src/ws-types.ts # generated
  - packages/api/src/implemented.test.ts
  - scripts/sync-contracts.test.mjs
  - packages/api/src/queries/** # only if the event's fields aren't applied today
  - apps/miniapp/src/lib/live.tsx # only if the event's fields aren't applied today; L3
  - packages/live/src/** # onDropChanged's facts (plan D5) and L5 (the resync's before/after)
  - docs/contract-requests/025-shared-copy-dropped-on-admin-change.md # → synced
  - apps/miniapp/src/features/drop/drop-detail.test.tsx # the spec's two ACs on Detail (plan)
  - apps/miniapp/src/features/join/joined-screen.test.tsx # its start test pins the event's status (plan)
  - e2e/live-backend.smoke.ts # scope 3: the 6 s wait's comment names B31a (plan D5)
  - docs/tasks/F71/**
---
# F71 — Sync 0.13.38: a drop's shared copies end on a change

**Read first:**
- drop-backend's CHANGELOG 0.13.38 (B31a, merged 5810133), with its "Frontend (mini-app)" and "Staging" lines;
- request 025;
- F66b's item 9 (`docs/tasks/F66/spec.md`): a non-final drop's read lives 60 s and is dropped on `postponed`, `started`,
  `closed`, `cancelled`;
- BACKLOG §3's 0.13.38 row.

## Goal
drop-backend answered request 025. An admin's or the engine's change to a drop ends the server's shared copies of the
drop reads within about a second, just before the drop's socket event. A re-read on the event is fresh in the common
case. The bound is "usually about a second, up to 5 s": while the server can't hear changes, a re-read can still get a
copy made before the change.

## Scope
1. `pnpm contract:sync` to 0.13.38 (descriptions only: no schema, path, WS event or `ErrorCode` change; the generated
   files should not change, or only in comments).
2. **The event's own fields win** (the WS schema's rule, restated by B31a):
   - on `postponed`, the cached drop takes the event's `startAt` and `postponedFromStartAt`;
   - on `started`, `closed`, `cancelled`, `paused` and `resumed`, the cached drop takes the status (and the times the
     event carries);
   - a re-read answer that arrives after the event and contradicts it (the ≤ 5 s degraded case) doesn't put the old
     start or status back.
   If F66b already does this, prove it with a test and change nothing. Otherwise do the smallest change in the drop's
   query or `lib/live.tsx`.
   - With it, F66b's two live-clock follow-ups (the same race): **L3**, a `GET /drops/{id}` in flight when a lifecycle
     message comes clears the stale mark with its older answer (re-mark once that read settles); **L5**, a resync's
     snapshot or lobby showing a new status calls no `onLifecycle` (compare before and after).
3. F64's smoke keeps its 6 s read past the shared age until staging's API and worker run B31a (the owner's pending
   redeploy). Leave it, with a comment naming B31a.
4. Request 025 → `synced`. BACKLOG §3's row ticked.

Out:
- A prize's end and a winner's handle sooner (still up to N; ask drop-backend only if a screen needs it).

## Acceptance criteria
1. Tests, each seen failing first (or, where F66b already covers it, a test that pins it):
   - a `postponed` event moves Detail's start, and a later re-read with the old start doesn't move it back;
   - a `cancelled` event's status survives a later re-read that still says SCHEDULED.
2. The smoke on the local drop-backend at 0.13.38 passes (it's relevant: a contract sync). If the local worker runs
   older code (it doesn't reload merges), say so in the report.
3. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper (lead), live-clock, quality, spec.

## Notes
- Size XS–S (~1 h).
