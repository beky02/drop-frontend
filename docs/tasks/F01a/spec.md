---
id: F01a
title: "Split from F01: workspace, apps and gates"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: []
frames: []
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F01a — Workspace, apps and gates

**Design frames:** —  
**Depends on:** —  
**Read first:** CLAUDE.md, KICKOFF §2–§4, docs/tasks/F01/spec.md, docs/tasks/F01/plan.md

## Goal
A pnpm + Turborepo workspace with the mini-app (static export) and admin skeletons, the stub packages, and
every gate later tasks rely on, so F02 onwards only adds features.

## Scope
- Everything in the F01 spec's scope **except** the contract pipeline, `packages/api` client and MSW (F01b):
  workspace, both apps with placeholder routes, `packages/config` (ESLint boundaries, tsconfig, Vitest),
  stub packages, Prettier, `pnpm` scripts (`dev`, `build`, `check`, `check-changed`, `verify`, `screens`,
  `size`, `format`, `storybook`), static-export guard, size-limit, Playwright + axe, CI, `.gitignore`.
- Versions and decisions as in `docs/tasks/F01/plan.md`.

Out (do not build here): F01b's scope; tokens and components (F03); i18n seeding and key check (F02).

## Acceptance criteria
1. `pnpm dev` serves the mini-app on :3000 and the admin on :3001.
2. `pnpm --filter miniapp build` produces `apps/miniapp/out/` with one HTML per route and no server-only
   features; the build fails if someone adds one (proved with a temporary Server Action, and by the guard's
   tests for every banned feature in CLAUDE.md rule 1).
3. Importing `@drop/api` from `packages/practice` fails lint, and so does every other boundary rule in
   CLAUDE.md.
4. `pnpm verify` is green on a fresh clone: check, build, static guard, size-limit (< 300 KB gzipped per
   route), Playwright smoke and axe on every route at 360×800.
5. `pnpm screens` writes an am and an en screenshot of every route to `e2e/screenshots/`.

## Notes
Split from F01 on 19 Nov 2026 (`docs/tasks/F01/plan.md`, Sub-tasks).
