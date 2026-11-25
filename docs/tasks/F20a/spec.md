---
id: F20a
title: "Lanes made safe: ports per checkout, superseded, fake timers, the e2e glob"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: []
lane: alone # both lanes depend on it
backend: [] # nothing: tooling and tests only
owns: [playwright.config.ts, package.json (scripts only; root devDependencies hold no Storybook), turbo.json,
  scripts/ports.mjs, scripts/ports.test.mjs, scripts/board.mjs, scripts/board.test.mjs, scripts/serve-static.mjs,
  scripts/api-mode.mjs, scripts/api-mode.test.mjs, packages/api/src/mocks/live-url.ts,
  packages/api/src/mocks/index.ts (the live-url export only), packages/api/src/mocks/browser-support.test.ts,
  apps/miniapp/package.json (the dev port only), apps/admin/package.json (the dev and start port only),
  apps/miniapp/src/lib/live-demo/demo.ts, apps/miniapp/src/lib/live-demo/panel.test.tsx,
  apps/miniapp/src/lib/live.test.tsx, apps/miniapp/src/features/topup/kept-order.test.tsx,
  apps/miniapp/src/features/join/use-join.test.tsx, docs/tasks/_template.md (the status comment only), e2e/live.ts,
  e2e/live-demo.ts (the control address only), e2e/live-socket.spec.ts (the address only), e2e/fake-live-server.ts
  (the listen port only), e2e/fake-live-server.test.ts (the origins only), e2e/dev.spec.ts,
  "e2e/live.spec.ts → e2e/live-build.spec.ts (renamed)",
  "e2e/stories.ts, e2e/stories.spec.ts, e2e/story-screens.spec.ts (deleted with their projects)"]
frames: []
touches_money: true # kept-order and use-join move to fake timers: money-reviewer checks no case is lost
touches_live: false
touches_ui: false # no screen changes
touches_api: false
touches_security: true # the live build's mock-free check follows the per-checkout fake-live port (LIVE_DEV_MARKERS)
---
# F20a — Lanes made safe: ports per checkout, `superseded`, fake timers, the e2e glob

**Design frames:** none (no screen changes)  
**Depends on:** —  
**Size:** M (split from F20, 25 Nov 2026)  
**Read first:** CLAUDE.md, docs/v2/plan.md §2 (lanes, merge protocol), §3 (file ownership) and §4 (the gate),
docs/tasks/F20/spec.md (the parent), docs/tasks/F04f/spec.md (A11) and BACKLOG's F04f `use-join` row and its tooling
row "A run id in `scopeFor()`", `playwright.config.ts`, the root `package.json` scripts, `packages/api/src/mocks/live-url.ts`,
`scripts/api-mode.mjs` (`LIVE_DEV_MARKERS`), `scripts/serve-static.mjs`, `e2e/fake-live-server.ts`, `e2e/live.ts`,
`scripts/board.mjs`.

## Goal
Two lanes can build and test at once without touching each other's servers, and every later task changes the e2e
suite by adding files only. This runs alone because both lanes depend on it: after it, no V2 task edits
`playwright.config.ts` or a root `package.json` script, and the board knows a task can be superseded.

## Scope
- **Ports per checkout:** `scripts/ports.mjs` gives `{ static, fakeLive, miniappDev, adminDev }` from the checkout's
  absolute path: the folder `drop-frontend` keeps 4173 / 4175 / 3000 / 3001; any other gets a block from a hash of
  its path (`DROP_PORT_BASE` overrides). `playwright.config.ts`, `pnpm dev`, `pnpm fake-live`, `serve-static.mjs`
  and the mock build use it. `live-url.ts` takes the port from `NEXT_PUBLIC_FAKE_LIVE_PORT` (set by
  `api-mode.mjs build mock` and `dev`, default 4175), and `LIVE_DEV_MARKERS` looks for the checkout's own address.
  `reuseExistingServer` then only ever finds this checkout's servers. `turbo.json` lists `scripts/ports.mjs` beside
  `scripts/api-mode.mjs` (next.config imports both).
- **A scope id per run** (BACKLOG tooling row "A run id in `scopeFor()`"): `pnpm dev` and `pnpm verify` in one
  checkout share its fake live server, so each run gets its own scope id and a verify never reads a dev session's
  scopes. `scopeFor()` (`e2e/live.ts`) already salts with a per-worker `RUN`: the plan checks whether the row's
  failure (verify red while `pnpm dev` holds the fake live port) still reproduces and fixes what is left.
- **Playwright config and root scripts, once for all of V2:**
  - remove the `stories` and `story-screens` projects, the Storybook web server and the `e2e/stories` import; with
    them go the files only they ran (`e2e/stories.ts`, `e2e/stories.spec.ts`, `e2e/story-screens.spec.ts`), which the
    new glob would otherwise pick up. Their checks come back in F20c (real browser) and F20b (component tests);
  - remove the root `storybook` and `storybook:build` scripts and the Storybook steps of `verify` and `screens`;
    `pnpm screens [--grep …]` = mock build + the static project;
  - the `static` project matches `*.spec.ts` minus `live-build.spec.ts` and `dev.spec.ts`, so later tasks only add
    files (`screens.spec.ts` joins it until F20c folds it into the area specs);
  - `e2e/live.spec.ts` becomes `e2e/live-build.spec.ts`, matched by the `live` project only.
- **Fake timers** in `kept-order.test.tsx` (F04f A11) and `use-join.test.tsx` (its 5 ms `answer()`/`flush()` waits).
- **Board:** `superseded` is a status; `board.mjs` counts it as done (deps satisfied, listed under Done); the
  template's status comment lists it.

Out (do not build here):
- Storybook's packages, stories and `stories.test.tsx`, the V1 token aliases (F20b); `checkScreen()` and the area
  specs (F20c); the e2e typecheck (F20c, F12's row).
- Any screen, copy or token change.
- The rest of F04f (A5 → F22, A13 → F24, A4 and "Try again waits for `Retry-After`" → F27, SEC1–SEC3 and the
  `welcome.test.tsx` fake timers → F33).
- `docs/tasks/README.md`, `BACKLOG.md`, CLAUDE.md, `.claude/`.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `scripts/ports.test.mjs`: the main checkout keeps its ports; `../drop-frontend-a` and `-b` get different blocks.
   Two worktrees run `pnpm verify` at the same time, both green, each serving its own `out/` (logs in report.md).
   `scripts/api-mode.test.mjs`: a live build with the checkout's fake-live address fails the check.
2. With `pnpm dev` running in the same checkout, `pnpm verify` is green and reads no scope of the dev session (log in
   report.md); a test shows two runs' `scopeFor()` ids differ for the same test.
3. A throwaway `e2e/zz.spec.ts` runs in the static project without a config edit; `live-build.spec.ts` runs only in
   `live` and `dev.spec.ts` only in `dev` (`playwright test --list` output).
4. `pnpm verify` has no Storybook step; its wall time before and after is in report.md.
5. `kept-order.test.tsx` and `use-join.test.tsx`: every case kept, run time before/after, a deliberate deadline or
   latch break still caught.
6. `scripts/board.test.mjs`: a task depending on a `superseded` one is ready; `superseded` counts as done.
7. `pnpm verify` passes; size-limit unchanged.

## Notes
- Between this task and F20c the old story e2e checks (per-story axe, 48 px, Amharic; Sheet focus, chips on one line,
  Tabs, BottomNav, motion) don't run: they went with their projects. F20c's coverage table brings each back; list
  them in report.md so F20c starts from that list.
- The plan marks superseded tasks `blocked` with a pointer until this lands; flipping them is the PM's (board files).
- Gate: docs/v2/plan.md §4. No copy in this task.
