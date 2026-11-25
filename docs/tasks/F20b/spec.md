---
id: F20b
title: "Storybook out, component tests, V1 token aliases"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20a]
lane: A
backend: [] # nothing: packages/ui, its tests and the docs that name Storybook
owns: [packages/ui/.storybook/**, packages/ui/src/**/*.stories.tsx, packages/ui/src/stories.test.tsx,
  packages/ui/src/**/*.test.tsx, packages/ui/package.json, packages/ui/tsconfig.json, packages/ui/README.md,
  pnpm-lock.yaml, pnpm-workspace.yaml (the esbuild comment only), .gitignore, .prettierignore,
  .github/workflows/ci.yml (STORYBOOK_DISABLE_TELEMETRY only), README.md, KICKOFF.md, packages/config/eslint.mjs,
  packages/config/eslint.test.ts, packages/ui/tokens.css, packages/ui/styles.css, packages/ui/src/tokens.test.ts,
  apps/miniapp/src/lib/live-demo/panel.tsx (the token rename only),
  "V1 *.tsx under packages/ui/src, apps/*/app, apps/*/src: the three token renames only"]
frames: []
touches_money: false
touches_live: false
touches_ui: true # design-match proves pixel identity across the rename; a11y-i18n checks the moved component tests
touches_api: false
touches_security: false
---
# F20b — Storybook out, component tests, V1 token aliases

**Design frames:** none (no screen changes: every PNG stays pixel-identical)  
**Depends on:** F20a (the Playwright projects, root scripts and `e2e/stories*` are already gone)  
**Size:** M–L (split from F20, 25 Nov 2026)  
**Read first:** CLAUDE.md, docs/v2/plan.md §3–§5, docs/tasks/F20/spec.md (the parent),
`packages/ui/src/stories.test.tsx` (`STATE`, `COVERAGE`), `packages/ui/.storybook/`, `packages/ui/README.md`,
`packages/config/eslint.mjs` (the `.storybook`/`*.stories` exception), `packages/ui/tokens.css`, `packages/ui/styles.css`,
`packages/ui/src/tokens.test.ts`, `docs/design/design-spec-v1.md` §2.

## Goal
Storybook goes (the owner: no Storybook) and nothing it proved is lost: every state check its stories made lives in
the component's own Vitest test. The three token names V2 reuses with other values are freed, with no V1 screen
changing by a pixel, so F21 can give them their V2 values.

## Scope
- **Storybook out:** the 32 `packages/ui/src/**/*.stories.tsx`, `packages/ui/.storybook/`, `storybook-static/` and
  its ignore lines (`.gitignore`, `.prettierignore`, the eslint ignore), the `storybook`/`build-storybook` scripts in
  `packages/ui/package.json` and the `storybook`, `@storybook/react-vite` deps (plus `vite`, `@tailwindcss/vite` and
  `@fontsource-variable/inter` if nothing else imports them) with the lockfile; root devDependencies hold none today.
  Also `.storybook` in `packages/ui/tsconfig.json`'s include, the `.storybook`/`*.stories` exception in
  `packages/config/eslint.mjs` (and its test), the Storybook lines in `packages/ui/styles.css`'s header comment, the
  mentions in `README.md`, `KICKOFF.md` and `packages/ui/README.md`, `STORYBOOK_DISABLE_TELEMETRY` in
  `.github/workflows/ci.yml`, and Storybook in `pnpm-workspace.yaml`'s esbuild comment. The root scripts, the
  Playwright projects and `e2e/stories*` went in F20a. Not CLAUDE.md or `.claude/` (edited in planning: CLAUDE.md
  says Storybook was removed).
- **`stories.test.tsx`:** each `STATE` check becomes a named test in that component's own `*.test.tsx`; each
  `COVERAGE` state that rendered in am and en gets a render test in both locales there. Then the file goes.
- **The three token names V2 reuses with other values** (`--c-text-2` / `--c-text-3` swap, `--e-sheet` changes):
  every V1 use (`text-text-2` ×105, `text-text-3` ×34, `border-text-2`, `bg-text-2`, `shadow-sheet` ×12, the inline
  `var(--c-text-2)` in `apps/miniapp/src/lib/live-demo/panel.tsx`, and any direct `var(--e-sheet)` such as
  `Sheet.tsx`'s) moves to role aliases `v1-secondary` (#55557a), `v1-body` (#3d3d5c) and `v1-sheet` in
  `packages/ui/tokens.css` and the `@theme` (the 3 uses in `packages/ui/styles.css`), at today's values. A mechanical
  rename with no rendering change, done before F21 so F21 only changes values. It touches the V1 live and waiting
  rooms, which F23 edits next in lane B: the PM doesn't start F23 while this is open (plan §2). A pin test holds the
  aliases to those values. `tokens.test.ts` (on `docs/design/design-spec-v1.md` since planning) accepts the three
  aliases as v1 §2's own values.

Out (do not build here):
- Playwright projects, root scripts, `e2e/` (F20a, F20c); `checkScreen()` (F20c).
- Any screen, copy or token value change (V2 values are F21's); V2 components (F24).
- `docs/tasks/README.md`, `BACKLOG.md`, CLAUDE.md, `.claude/`.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `rg -il --hidden storybook` outside `docs/`, `.claude/`, `.git/` and CLAUDE.md finds nothing (`--hidden`, so
   `.github/` and the ignore files count); `pnpm why storybook` is empty (output).
2. report.md has the coverage table: every old check (each `STATE` key, each `COVERAGE` render) → the test that now
   proves it; one deliberate break shown per component, not per check.
3. `pnpm screens` before and after the rename, on the same base: every PNG pixel-identical (the diff command and its
   output in report.md).
4. The alias pin test fails if `v1-secondary` takes `#3d3d5c` (shown); `rg` finds no `text-text-2`, `text-text-3`,
   `*-text-2` or `shadow-sheet` utility and no `var(--c-text-2)`, `var(--c-text-3)` or `var(--e-sheet)` left in
   `packages/ui/src`, `apps/*/app` or `apps/*/src`.
5. `pnpm verify` passes; size-limit unchanged.

## Notes
- `.claude/` and CLAUDE.md were already cleaned in planning (25 Nov 2026): the `pnpm storybook*` allow, the
  `storybook` launch config and the skill's "Storybook story + test" are gone.
- Runs in lane A beside F22 and then F20c (lane B): neither touches `packages/ui`, the lockfile or a V1 screen.
- Gate: docs/v2/plan.md §4. No copy in this task.
