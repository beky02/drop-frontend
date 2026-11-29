# F38 — plan (Storybook out, its checks as component tests)

**Auto-approved** (chain mode, lane A; the PM's brief, 29 Nov 2026: one task, lean, M, no screen changes). Scoped by
the lead (M with option B, L with A; A taken, in parallel). Panel: spec-verifier, quality-reviewer, a11y-i18n (tests
move: the PM's brief).

## Understanding
The owner wants no Storybook. Its 32 stories files, `.storybook/`, scripts, dependencies and every mention go, and
nothing they proved is lost: `stories.test.tsx` rendered every story in am and en (some text, no `TODO(am)`) and ran a
DOM check (`STATE`) for most. Each of those now lives in the component's own `*.test.tsx`, through one small helper,
and the file goes. No screen and no app code changes.

## Doc conflicts and decisions
- **Spec fixes:** `lane: free` → A (the PM); "Components F36 deleted need no test" — F36 hasn't run, so every V1
  component keeps its states (F36 deletes them with their tests).
- **D1 (the lead): all 32 titles or only the 12 apps import?** All (option A). The spec asks for every `STATE` check
  and `COVERAGE` render; three agents port them in parallel, so the lead's L sizing (sequential) doesn't apply; and the
  19 V1 components no app imports keep their states tested until F36 deletes them with their tests. The F20b-renamed
  stories get their first render since the rename here (BACKLOG, F20b Gaps).
- **V1 practice variants** (`Banner variant="practice"`, `StatusLine status="practice"`, `BidButton state="practice"`;
  `live.practiceBanner`/`practiceStatus`): they stay for F36 (the PM). Their stories' checks move like any other, so
  the variants stay tested until F36 removes them.
- **`DesignSystem/Tokens › Board`:** a visual board of the tokens, no component. It goes without a moved render test:
  `src/tokens.test.ts` already checks every token's value (coverage table row says so).
- **AC 1 and `e2e/check-screen.ts`:** its header comment says "Storybook's e2e…"; outside `owns` (e2e is F20a/F20c's),
  but AC 1's `rg` counts it. One comment line, reworded; listed for the PM.
- **Dependencies:** `storybook`, `@storybook/react-vite`, and `vite`, `@tailwindcss/vite`, `@fontsource-variable/inter`
  (only `.storybook/` and `stories.test.tsx` import them; vitest brings its own vite).

## Design
- `packages/ui/src/test/states.tsx`: `itRendersEachState([{ name, render, check?, noText? }])` — one test per state
  and language ("<name> renders in am|en"): some text unless `noText`, no `TODO(am)`, then `check(document.body)`.
- Each component's test gets a `describe("<Component>'s states (were stories, F38)")` with one case per old story
  (same name, the story's args or render copied), its `STATE` check verbatim, `noText` for the old `NO_TEXT` ones.
- Then: delete the stories, `stories.test.tsx`, `.storybook/`; the scripts and deps (`pnpm install` → lockfile); the
  `.storybook` include (tsconfig), the eslint ignore and default-export exception; `.gitignore`/`.prettierignore`
  lines; `STORYBOOK_DISABLE_TELEMETRY` (CI); the esbuild comment; `styles.css`'s header and its `*.stories.tsx`
  `@source not`; README, KICKOFF and `packages/ui/README.md`.
- No route, API, money, clock or copy change.

## Screens and states
None (no screen changes; the PM: no screenshots). The moved checks render components in jsdom, en and am.

## Files
`packages/ui/src/test/states.tsx` (new); `packages/ui/src/**/*.test.tsx` (the moved states; `product-row/
ProductRow.test.tsx` new); deleted: `packages/ui/src/**/*.stories.tsx`, `packages/ui/src/stories.test.tsx`,
`packages/ui/.storybook/**`; `packages/ui/{package.json,tsconfig.json,styles.css,README.md}`; `pnpm-lock.yaml`;
`pnpm-workspace.yaml` (comment); `.gitignore`, `.prettierignore`; `.github/workflows/ci.yml` (one env line);
`packages/config/eslint.mjs`; `README.md`, `KICKOFF.md`. Outside `owns`: `packages/ui/styles.css` (its header and
`@source not` name stories; the spec's scope lists it, its `owns` doesn't), `e2e/check-screen.ts` (one comment line,
AC 1).

## Acceptance criteria → tests
| AC | test / command | how |
|---|---|---|
| 1 | `rg -il --hidden storybook` (outside docs/, .claude/, .git/, CLAUDE.md, node_modules) → nothing; `pnpm why storybook` → empty | output in report.md |
| 2 | each component's "…'s states (were stories, F38)" block | the coverage table in report.md, one deliberate break per component |
| 3 | `pnpm verify`; `du -sh node_modules` before (772M) and after | output in report.md |

## Risks
A check that silently weakens in the move (a story's args not copied, a fake clock lost): each case keeps the story's
name and its check verbatim, and one break per component proves the block bites. Lockfile churn: only removals; lane B
doesn't touch it (the PM). No bundle change (dev-only deps).

## Out of scope
Playwright and `e2e/` beyond AC 1's comment; token renames; any screen; F36's V1 removal; the board files.

## Sub-tasks
None (M, one area).
