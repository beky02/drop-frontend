---
id: F47b
title: "The real-backend smoke for 0.13.29: Me's stats, Home's Get started and Don't show on drop-backend"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # the PM, 30 Nov 2026: F47's smoke step, after F44 (both edit the smoke)
depends_on: [F47, F44]
backend: [B22e]
frames: ["V2Home", "V2HomeFirst", "V2Me"]
touches_money: false
touches_live: false
touches_ui: false
touches_api: true
touches_security: true # the consent path of Don't show on the real server
owns:
  - e2e/live-backend.smoke.ts # the steps below only
  - packages/api/src/mocks/** # F47's follow-ups Q3 and C3 (the mock's dropJoined from stats; the sample's monthWins)
  - docs/tasks/F47b/**
---
# F47b — The real-backend smoke for 0.13.29

**Read first:** docs/tasks/F47/report.md (Follow-ups), docs/tasks/F44/report.md (the smoke's room steps and its dev-CA
setup), `e2e/live-backend.smoke.ts`; memories `smoke-from-a-worktree`, `drop-backend-dev-quirks`.

## Goal
F47 wired Me's stats and Home's Get started to drop-backend's 0.13.29; its smoke step waited for F44 (both edit the
smoke). F44 is merged: prove them on the real server.

## Scope
1. **The smoke (drop-backend with `DEV_TLS=1`, `make seed-drop`, a fresh number):** a fresh account's `GET /me` has
   `stats` 0/0/0 and Home shows Get started; after its join in the app, `dropsJoined` 1, Me's tile 1 and the
   checklist's join step done (or the card gone, as the board says); "Don't show" closes the card and `GET /me`'s
   `onboarding.checklistHidden` and `preferences.homeChecklistHidden` agree. Each step seen failing first.
2. F47's mock follow-ups: the mock's `onboarding.dropJoined` derived from `stats` in `GET /me`, with the seeds that
   contradict it fixed (Q3); the sample's `monthWins` from its won drop's close (C3).

Out: speed work; copy; contract syncs (lane B's or the next sync task's); `apps/admin`.

## Acceptance criteria
1. The steps pass on drop-backend, each seen failing first.
2. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: contract-keeper, quality, security, spec.

## Notes
- Size S (~1 h).
