---
id: F12e
title: "F12b's part without a device: the real-backend journeys, Lighthouse under throttling, release checks in scripts"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # the PM, 30 Nov 2026 (mini-app first)
depends_on: [F12d, F39, F41]
frames: []
touches_money: true # the journeys' join, bid, claim and refund amounts
touches_live: true # joining while live, the room under throttling
touches_ui: false
touches_api: true
touches_security: true # the https base, the live-build markers, the nginx syntax check
owns:
  - e2e/live-backend.smoke.ts
  - e2e/smoke.spec.ts
  - playwright.smoke.config.ts
  - scripts/api-mode.mjs # the live-build markers and the predeploy check
  - scripts/lighthouse* # new
  - scripts/nginx-syntax* # new: reads render.mjs's output only (F42 owns deploy/nginx/**)
  - lighthouserc* # new, if the plan picks @lhci/cli
  - package.json # new scripts and dev dependencies only
  - apps/miniapp/src/config/env* # the https base check, if it lives there (list the file in plan.md)
  - docs/tasks/F12e/**
  - docs/tasks/F12b/spec.md # its scope, once F12e takes the part without a device
---
# F12e — F12b's part without a device

**Read first:** docs/tasks/F12b/spec.md and docs/tasks/F12/spec.md (scope, budgets, device notes); F36's and F41's
reports (what the smoke covers today: 19 steps, F32b's claim skipped for want of a seeded award); F39's report (the
rendered CSP, S6); BACKLOG §4 "F12 — hardening"; memories `smoke-from-a-worktree`, `drop-backend-dev-quirks`.

## Goal
Everything F12b asks that a laptop can prove, proven before the owner's phone and telebirr: the full journeys on a local
drop-backend, the performance budgets under a low-end profile, and the release checks run by a script rather than by
hand. F12b keeps only what needs a real device or telebirr.

## Scope
1. **The journeys on a local drop-backend** (`DROP_PORT_BASE=4173 pnpm smoke`, fresh numbers, never `make dev`):
   - join → bid → win → claim, the claim on a real award (F32b's skipped step);
   - joining while a drop is live (ADR-F10): the entry and the max spend shown before the first bid;
   - a cancelled drop: the entry and bids come back, the wallet and transactions say so.
   Paid bids only (ADR-F09); no top-up (phase 1, `flags.topup` off). If drop-backend has no way to make an award or a
   cancelled drop in dev (it has `seed-drop`, `test-credit`, `admin-token`), ask its PM session
   (`local_d5ded215-9fd6-4c23-ae87-c841adafea20`) through the PM; don't fake it.
2. **Budgets under a low-end profile** (4× CPU, slow 3G, 360 × 800): TTI < 4 s on Home, Detail and the live room;
   the room's input-to-spinner < 100 ms. A script the gate can run (Lighthouse CI or Playwright with CDP throttling;
   the plan picks, a dev dependency only), its report in `report.md`. Not added to `pnpm verify` unless it runs under a
   minute.
3. **Release checks in scripts:** `nginx -t` on `render.mjs`'s output (F39 S6; a Docker `nginx:1.27` when present,
   a clear skip otherwise); `api-mode check apps/miniapp --expect live` as the predeploy step (F01d); a production live
   build refuses a non-`https:` `NEXT_PUBLIC_API_BASE_URL` at build start (F01d Q8/SEC4); `drop.mocks.sim` among the
   live-build markers (BACKLOG §4 F12).

Out (do not build here):
- Real devices, telebirr UAT, Amharic on a real Android and iPhone, the screen-reader pass, the device notes (F05c–F05e):
  F12b.
- F42's files (`deploy/nginx/**`, the kit, the follow-ups); the bundle-splitting rows of BACKLOG §4 F12; `apps/admin`;
  `packages/core-ts`; contract syncs.

## Acceptance criteria
1. The three journeys pass on the local drop-backend; the claim step no longer skips. Each new step was seen failing
   first (a wrong amount or a missing screen).
2. The low-end profile's numbers for Home, Detail and the room in `report.md`, each under its budget, or the gap named
   with its cause (a follow-up, not a fix here, if it needs a bundle change).
3. `nginx -t` on the rendered conf, the predeploy `api-mode` check, the https base and the `sim` marker each run from a
   script with a red case proven (a bad conf, a mock build, an `http:` base, a build with the sim).
4. F12b's spec lists only what needs a device or telebirr. `pnpm verify` green; no BLOCKER or MAJOR open.

## Notes
- Split from F12b by the PM (30 Nov 2026): the owner's phone and telebirr are the only things F12b should wait for.
