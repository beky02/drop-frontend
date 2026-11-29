---
id: F38
title: "Storybook out, its checks as component tests"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F35] # the hardening phase: after every V2 screen (the owner's order, 25 Nov 2026)
lane: A # lane A takes it after F35 (the PM, 29 Nov 2026)
backend: [] # nothing: packages/ui, its tests and the docs that name Storybook
owns: [packages/ui/.storybook/**, packages/ui/src/**/*.stories.tsx, packages/ui/src/stories.test.tsx,
  packages/ui/src/**/*.test.tsx, packages/ui/package.json, packages/ui/tsconfig.json, packages/ui/README.md,
  pnpm-lock.yaml, pnpm-workspace.yaml (the esbuild comment only), .gitignore, .prettierignore,
  .github/workflows/ci.yml (STORYBOOK_DISABLE_TELEMETRY only), README.md, KICKOFF.md, packages/config/eslint.mjs,
  packages/config/eslint.test.ts,
  # The lead's spec fixes (29 Nov 2026): the moved checks' helper, the Tailwind entry's story lines, AC 1's one e2e comment.
  packages/ui/src/test/**, packages/ui/styles.css, e2e/check-screen.ts (its header comment only)]
frames: []
touches_money: false
touches_live: false
touches_ui: false # no screen changes; a11y-i18n checks the moved component tests
touches_api: false
touches_security: false
---
# F38 — Storybook out, its checks as component tests

**Design frames:** none  
**Depends on:** F35 (the hardening phase). F20a already took Storybook out of the gate (the Playwright projects,
root scripts and `e2e/stories*`), so until this task only the stories and the `stories.test.tsx` Vitest file remain.  
**Size:** M. Moved out of F20b on 25 Nov 2026 by the owner's order: UI first (tab pages, drop, live), then login,
then performance and hardening.  
**Read first:** CLAUDE.md, docs/v2/plan.md §4–§5, docs/tasks/F20/spec.md (the parent),
`packages/ui/src/stories.test.tsx` (`STATE`, `COVERAGE`), `packages/ui/.storybook/`, `packages/ui/README.md`,
`packages/config/eslint.mjs` (the `.storybook`/`*.stories` exception).

## Goal
Storybook goes (the owner: no Storybook) and nothing it proved is lost: every state check its stories made lives in
the component's own Vitest test.

## Scope
- **Storybook out:**
  - the stories and config: the 32 `packages/ui/src/**/*.stories.tsx`, `packages/ui/.storybook/`,
    `storybook-static/` and its ignore lines (`.gitignore`, `.prettierignore`, the eslint ignore);
  - scripts and dependencies: the `storybook`/`build-storybook` scripts in `packages/ui/package.json`, and the
    `storybook` and `@storybook/react-vite` deps with the lockfile (plus `vite`, `@tailwindcss/vite` and
    `@fontsource-variable/inter` if nothing else imports them);
  - config: `.storybook` in `packages/ui/tsconfig.json`'s include, and the `.storybook`/`*.stories` exception in
    `packages/config/eslint.mjs` (and its test);
  - mentions: `README.md`, `KICKOFF.md`, `packages/ui/README.md`, the Storybook lines in `packages/ui/styles.css`'s
    header comment, `STORYBOOK_DISABLE_TELEMETRY` in `.github/workflows/ci.yml`, and `pnpm-workspace.yaml`'s
    esbuild comment.
- **`stories.test.tsx`:**
  - each `STATE` check becomes a named test in that component's own `*.test.tsx`;
  - each `COVERAGE` state that rendered in am and en gets a render test in both locales there;
  - then the file goes.
  F36 hasn't run (it depends on this task), so every component keeps its states, the 19 no app imports too; F36
  deletes them with their tests (the plan, D1).

Out (do not build here):
- Playwright and `e2e/` (F20a, F20e, F20f) beyond `e2e/check-screen.ts`'s comment; token renames (F20b); any screen change.
- `docs/tasks/README.md`, `BACKLOG.md`, CLAUDE.md, `.claude/` (already say Storybook is gone).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `rg -il --hidden storybook` outside `docs/`, `.claude/`, `.git/` and CLAUDE.md finds nothing (`--hidden`, so
   `.github/` and the ignore files count); `pnpm why storybook` is empty (output).
2. report.md has the coverage table: every old check (each `STATE` key, each `COVERAGE` render) → the test that now
   proves it; one deliberate break shown per component, not per check.
3. `pnpm verify` passes; `node_modules` is smaller (the `du` before and after in report.md).

## Notes
- F36 runs after this task (its `depends_on`): the V1 components' moved states go with them there.
- Gate: docs/v2/plan.md §4. No copy in this task.
