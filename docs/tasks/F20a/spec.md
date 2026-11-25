---
id: F20a
title: "Lanes made safe: ports per checkout, a scope per run, the e2e glob, superseded"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: []
lane: alone # both lanes depend on it
backend: [] # nothing: tooling and tests only
owns: [playwright.config.ts, package.json (scripts only; root devDependencies hold no Storybook), turbo.json,
  scripts/ports.mjs, scripts/ports.test.mjs, scripts/board.mjs, scripts/board.test.mjs, scripts/serve-static.mjs,
  scripts/api-mode.mjs, scripts/api-mode.test.mjs, packages/api/src/mocks/live-url.ts,
  packages/api/src/mocks/index.ts (the live-url export only), packages/api/src/mocks/browser-support.test.ts,
  apps/miniapp/package.json (the dev port only), apps/admin/package.json (the dev and start port only),
  apps/miniapp/src/lib/live-demo/demo.ts, apps/miniapp/src/lib/live-demo/panel.test.tsx,
  apps/miniapp/src/lib/live.test.tsx, apps/miniapp/next.config.ts (the fake-live port's env only),
  docs/tasks/_template.md (the status comment only), e2e/live.ts, e2e/live.test.ts (new: scopeFor's run id),
  "docs/tasks/F20/spec.md, docs/tasks/F20d/spec.md, docs/tasks/README.md (the F20a and F20d rows: the owner's split)",
  "README.md, KICKOFF.md (the `pnpm storybook` line only: the root script is gone)",
  e2e/live-demo.ts (the control address only), e2e/live-socket.spec.ts (the address only), e2e/fake-live-server.ts
  (the listen port only), e2e/fake-live-server.test.ts (the origins only), e2e/dev.spec.ts,
  "e2e/live.spec.ts → e2e/live-build.spec.ts (renamed)",
  "e2e/stories.ts, e2e/stories.spec.ts, e2e/story-screens.spec.ts (deleted with their projects)"]
frames: []
touches_money: false # the fake timers (kept-order, use-join) moved to F20d, which carries the flag
touches_live: false
touches_ui: false # no screen changes
touches_api: false
touches_security: true # the live build's mock-free check follows the per-checkout fake-live port (LIVE_DEV_MARKERS)
---
# F20a — Lanes made safe: ports per checkout, a scope per run, the e2e glob, `superseded`

**Design frames:** none (no screen changes)  
**Depends on:** —  
**Size:** M, about 2 h (split from F20, 25 Nov 2026; its fake timers split again into [F20d](../F20d/spec.md) by
the owner, 25 Nov 2026)  
**Read first:** CLAUDE.md, docs/v2/plan.md §2 (lanes, merge protocol), §3 (file ownership) and §4 (the gate),
docs/tasks/F20/spec.md (the parent), BACKLOG's tooling row "A run id in `scopeFor()`", `playwright.config.ts`, the root `package.json` scripts, `packages/api/src/mocks/live-url.ts`,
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
    new glob would otherwise pick up. Their checks come back in F20c (real browser) and F38 (component tests);
  - remove the root `storybook` and `storybook:build` scripts and the Storybook steps of `verify` and `screens`;
    `pnpm screens [--grep …]` = mock build + the static project;
  - the `static` project matches `*.spec.ts` minus `live-build.spec.ts` and `dev.spec.ts`, so later tasks only add
    files (`screens.spec.ts` joins it until F20c folds it into the area specs);
  - `e2e/live.spec.ts` becomes `e2e/live-build.spec.ts`, matched by the `live` project only.
- **Fake timers** in `kept-order.test.tsx` and `use-join.test.tsx`: moved to [F20d](../F20d/spec.md) (the owner, 25 Nov
  2026), with BACKLOG's F04f row "fake timers next to A11".
- **Board:** `superseded` is a status; `board.mjs` counts it as done (deps satisfied, listed under Done); the
  template's status comment lists it.

Out (do not build here):
- Storybook's packages, the stories and `stories.test.tsx`, whose checks become component tests (F38); the V1 token
  aliases (F20b); `checkScreen()` and the area specs (F20c); the e2e typecheck (F20c, F12's row).
- The fake timers (F20d).
- Any screen, copy or token change.
- The rest of F04f (A11 → F20d, A5 → F22, A13 → F24, A4 and "Try again waits for `Retry-After`" → F27, SEC1–SEC3 and
  the `welcome.test.tsx` fake timers → F33).
- BACKLOG's "Cap the fake server's scopes and frame logs" (F05b SEC3): it stays where it is.
- `docs/tasks/README.md` beyond the F20a and F20d rows, `BACKLOG.md`, CLAUDE.md, `.claude/`.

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
5. (Moved to F20d, the owner, 25 Nov 2026: the fake timers.)
6. `scripts/board.test.mjs`: a task depending on a `superseded` one is ready; `superseded` counts as done.
7. `pnpm verify` passes; size-limit unchanged.

## Notes
- Between this task and F20c the old story e2e checks (per-story axe, 48 px, Amharic; Sheet focus, chips on one line,
  Tabs, BottomNav, motion) don't run: they went with their projects. F20c's coverage table brings each back; list
  them in report.md so F20c starts from that list. The stories themselves and `stories.test.tsx` stay until F38,
  which turns their state checks into the components' own Vitest tests.
- The plan marks superseded tasks `blocked` with a pointer until this lands; flipping them is the PM's (board files).
- Gate: docs/v2/plan.md §4. No copy in this task.
- 25 Nov 2026, the owner's answers at the gate: split (AC5's fake timers → F20d; this task keeps AC1–4, 6, 7, stays
  alone, `touches_money: false`, keeps `touches_security`); Storybook's packages, stories, `stories.test.tsx` and the
  component tests point to F38 (since 5696c43), not F20b; the tooling row "A run id in `scopeFor()`" folds in (AC2).
