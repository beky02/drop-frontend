# F22c — The `x-implemented` gate: the contract's marks as tables: report

## Review brief
- **Marks → tables** (`scripts/sync-contracts.mjs`): `markProblems` (a port of drop-backend `_check`/`_markable`, minus its
  two implemented-view rules, plus one stricter rule: plan D3, D4), `readMarks` (a port of `_collect`, keys per plan D1,
  path-level parameters per D2, two marks with one key refused), `generateMarks` (banner, a doc comment per table,
  formatted with the repo's Prettier config: D5). `generatedFrom` reads the marks first, so a refused mark fails before
  anything is generated or written; `GENERATED.marks` puts the file under `--check-generated` (in `pnpm check`).
- **Generated file** `packages/api/src/implemented.gen.ts`: written by `CONTRACTS_SRC=contracts node scripts/sync-contracts.mjs`
  (never by an edit; the guard denies it). 0.12.1 has no marks: every table empty. Nothing imports it (F23 will).
- **Worktree default** (AC4, BACKLOG row): `defaultSource(root)` asks git for the top level and common dir; from any
  checkout the default is `../drop-backend/contracts` next to the main checkout; outside git, next to the root (D6).
- **Tests** (`scripts/sync-contracts.test.mjs`) on a new fixture `scripts/fixtures/contract-marks/{openapi.yaml,ws-events.schema.json}`:
  exact tables, the generated text evaluated, 13 refusal cases, end to end through the script, today's contract, and
  a temp repo with `git worktree add`.
- **Risk:** the keys are what F23's gate will look up, and a checker stricter than drop-backend's would fail F23's sync.
  AC2 runs both on 0.13.1: same marks. Decisions are the planner's (auto mode, no owner question). Not done: the
  session-start hook's copy of the path bug (`.claude/`, a note for the PM), anything at run time (F23).

## Self-review
- Server is right, money, clock, idempotency, static export, privacy, copy, screens: not touched (no app code; nothing
  imports the generated file).
- New values: the three generated files are listed once in `GENERATED`; `--check` and `--check-generated` both use
  `generatedFrom`, so the marks file is in both. `defaultSource` is used only when `CONTRACTS_SRC` is unset.
- Async tests: the script runs are synchronous (`spawnSync`); `generateMarks` is awaited before each assertion.
- Boundaries: `scripts/` imports `prettier` (a root devDependency); `packages/api` gains a file that imports nothing.
- Docs: plan Files and AC→tests match the test names (see Acceptance criteria).
