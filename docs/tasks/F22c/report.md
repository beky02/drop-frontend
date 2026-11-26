# F22c — The `x-implemented` gate: the contract's marks as tables: report

## Review brief
- **Marks → tables** (`scripts/sync-contracts.mjs`): `markProblems` (a port of drop-backend `_check`/`_markable`, minus its
  `required` rule, plus one stricter rule: plan D3, D4), `readMarks` (a port of `_collect`, keys per plan D1,
  path-level parameters per D2, two marks with one key and different tasks refused), `generateMarks` (banner, a doc comment per table,
  formatted with the repo's Prettier config: D5). `generatedFrom` reads the marks first, so a refused mark fails before
  anything is generated or written; `GENERATED.marks` puts the file under `--check-generated` (in `pnpm check`).
- **Generated file** `packages/api/src/implemented.gen.ts`: written by `CONTRACTS_SRC=contracts node scripts/sync-contracts.mjs`
  (never by an edit; the guard denies it). 0.12.1 has no marks: every table empty. Nothing imports it (F23 will).
- **Worktree default** (AC4, BACKLOG row): `defaultSource(root)` asks git for the top level and common dir; from any
  checkout the default is `../drop-backend/contracts` next to the main checkout; outside git, next to the root (D6).
- **Tests** (`scripts/sync-contracts.test.mjs`) on a new fixture `scripts/fixtures/contract-marks/{openapi.yaml,ws-events.schema.json}`:
  exact tables, the generated text evaluated and Prettier-checked, 19 refusal cases, end to end through the script, today's contract, and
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

## Automated gate
| Check | Result | Command |
|---|---|---|
| check (before review) | PASS | `pnpm check` on 00befdc; again after the fixes on ca92bb1 |
| build | PASS | `pnpm build` |
| size-limit | PASS, unchanged (below) | `pnpm size` |
| area e2e | n/a | no UI area: the change is a build-time script |
| AC2 cross-check | PASS (report only) | `node <scratchpad>/tools-mine/compare.mjs` on drop-backend `c41e52f` |
| AC4 here | PASS | `pnpm contract:sync --check` → exit 1 (drift against `/Users/bereketchane/Downloads/drop-backend/contracts`), was 2 |
| verify (before the fixes) | PASS | `pnpm verify` on 8ce54be: e2e live 14, static 801, dev 2 passed, none retried |
| verify (final) | PASS (4 min 25 s; unit: api 1305, miniapp 1063, ui 501, live 222, core-ts 164 with the golden CSVs, scripts 173; e2e live 14, static 801, dev 2; none retried; size-limit as below) | `pnpm verify` on ca92bb1 (main e2d227d already in the branch: `git log HEAD..main` is empty) |

Size-limit, gzipped first load, budget 300 kB (F22c, against F22b's "after" figures): `/` 266.63, `/claim` 266.52,
`/drop` 274.73, `/drop/live` 280.52, `/drop/result` 266.90, `/drop/wait` 272.54, `/practice` 253.38, `/settings` 264.82,
`/settings/fairness` 266.46, `/settings/help` 253.40, `/settings/how` 259.26, `/settings/limits` 265.52, `/wallet` 253.36,
`/welcome` 257.33. Ten routes equal F22b's; four read +0.01 kB (`/practice`, `/settings/help`, `/wallet`, `/welcome`),
which F22b's later fix commits on main explain: nothing imports `implemented.gen.ts`, and none of its names
(`NOT_IMPLEMENTED`, `wsMessages`, `requestBodies`) is in `apps/miniapp/out` or `apps/admin/.next/static`.

## Acceptance criteria
| AC | Status | Evidence |
|---|---|---|
| 1 | PASS | `sync-contracts.test.mjs` › "the contract's marks: implemented.gen.ts (F22c AC 1)": "lists every mark of the fixture in its table, keyed as F23 looks it up", "writes them as `as const` tables, Prettier-clean", "keeps one entry for two marks with one key and one task, as drop-backend lists both", 19 × "refuses … naming where it sits", "on today's contracts/ every table is empty, and so is the committed file", "a refused mark fails the sync and writes nothing", "a mark synced from CONTRACTS_SRC lands in implemented.gen.ts; --check-generated holds it" — the file's 44/44 pass |
| 2 | PASS (report only; re-run after the fixes) | on drop-backend `c41e52f` (0.13.1), `readMarks` lists the same marks, by JSON pointer and task, as `contract_marks.marks()`: OpenAPI 79 `x-implemented` (operations 17, responses 5, requestBodies 1, parameters 4, schemas 6, properties 46), 19 values, 38 pending; WS 10 (wsMessages 2, wsDefs 1, wsProperties 7), 5 pending. "only ours: [] / only theirs: []"; pending equal as (task, change). `python -m tools.contract_marks` exits 0 on the copy. The generated 0.13.1 file: 385 lines, keys as the spec's examples (`GET /drops/{dropId}/bids?order`, `DropSummary.code`, `ws:lobby`, `ws:lobby.tick`, `ErrorCode.ENTRY_FEE_ACK_REQUIRED`) |
| 3 | PASS | final `pnpm verify` green on ca92bb1 (Automated gate); size-limit unchanged (above, same figures before and after the fixes) |
| 4 | PASS | "where the contract comes from" › "from a linked worktree, defaults to ../drop-backend/contracts next to the main checkout" (temp repo, `git worktree add`; the main checkout as a git repo too); the existing non-git default test still passes; `pnpm contract:sync --check` here exits 1, not 2 |

Fixture cross-check (D7, re-run after the fixes): drop-backend's `mark_problems()` finds nothing in
`scripts/fixtures/contract-marks/`, and its `marks()` lists the same pointers and tasks as ours except the path-level
`tenant` header, which we list under each of its two operations (D2) and it lists once; pending 8 = 8.

## Tests proven
Each broken in `scripts/sync-contracts.mjs` (a copy restored after each run), the named test run red, then green again:
- "lists every mark of the fixture…": descending into a marked node (marks inside listed); the path-level override
  ignored (`if (!own)` → `true`); WS messages keyed by `$defs` name instead of `type`; WS messages and properties in one
  table; keys left unsorted.
- "refuses x-implemented on a node that can't carry it" and "…on the WS root": `markable()` always true.
- "refuses x-implemented: true": that rule removed. "refuses x-task without the mark": that rule removed.
- "refuses a task id that isn't drop-backend's" (and "a value without a task id"): `TASK_ID` → `/./`.
- "refuses a value that isn't in its enum", "…x-unimplemented-values that isn't a mapping", "…an x-pending entry
  without a change", "…a marked oneOf entry whose $def isn't marked", "…a marked oneOf entry without a $ref",
  "…two marks with one key", "…a marked parameter without a name": each rule's condition → `false`.
- "a refused mark fails the sync and writes nothing": `readMarks` no longer throws on problems.
- "a mark synced from CONTRACTS_SRC lands…": `GENERATED.marks` left out of `generatedFrom`.
- "writes them as `as const` tables": every table written as `{}`.
- "on today's contracts/ … the committed file": the generated doc comment changed (committed file stale).
- "from a linked worktree…": the default back to `resolve(root, "../drop-backend/contracts")` (exit 2, as before
  the fix; also red before the implementation).

Review fixes (ca92bb1), each test written first and red before the fix (7 failing), then broken again after it:
- Q1/C2 "lists every mark…" (fixture: a path-level `view` enum value and pending): `keysOf` back to one key for
  everything under a path-level parameter.
- C5 "lists every mark…" (fixture: `Thing.requestBody`): `tableOf` checks `requestBody` before `properties` again.
- Q2/C3 "keeps one entry for two marks with one key and one task…": every twin refused again. Q7 (same test):
  `found` keeps only the first twin.
- C4 "refuses an unmarked $ref to a marked schema…": that rule's condition → `false`.
- Q3 "refuses two problems at once…": the parameter problem thrown instead of collected (only the first is named).
- Q4 "writes them as `as const` tables, Prettier-clean": `generateMarks` returns the text unformatted.
- Q5 "on today's contracts/ …": a stray `wsValues` entry added (`toEqual` now fails; `toMatchObject` didn't).
- Q6 "refuses an empty x-pending" (`entries.length > 0` removed), "…an x-pending entry without a task id" (its
  `TASK_ID` test removed), "…an x-pending that isn't a list" (the whole rule off; with only `Array.isArray` removed it
  stays red-free, as the length check refuses an object too).

## Screens
None: no UI (`touches_ui: false`).

## Review findings
Panel on 8ce54be: spec-verifier PASS, quality-reviewer PASS, contract-keeper PASS. No BLOCKER or MAJOR.

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality (C2 contract-keeper) | MINOR | an enum value or pending entry on a path-level parameter was keyed without a method, so F23 would miss it | fixed in ca92bb1 (D2) |
| Q2 | quality (C3 contract-keeper) | MINOR | two marks with one key were refused even with one task (drop-backend accepts and lists both) | fixed in ca92bb1 (D3) |
| Q3 | quality | MINOR | a parameter problem was thrown alone, a dangling `$ref` misnamed, collisions shown only on a second run | fixed in ca92bb1: every problem collected, one refusal |
| Q4 | quality | MINOR | "Prettier-clean" not asserted | fixed in ca92bb1 (`prettier.check`, the repo's config with its plugin) |
| Q5 | quality | MINOR | `toMatchObject` with `{}` tables is vacuous | fixed in ca92bb1 (`toEqual`) |
| Q6 | quality | MINOR | x-pending branches untested; a message without its pointer; no multi-problem case | fixed in ca92bb1 (5 cases) |
| Q7 | quality | MINOR | `found` returned but unused | fixed in ca92bb1: asserted in two tests; kept for AC2's cross-check |
| C1 | contract-keeper (S notes, spec-verifier) | MINOR | a field of a `$ref` request body is keyed by its schema (`PreferencesPatch.homeChecklistHidden`), with no operation → schema link, so F23's "refuse a marked request field" can't see it; the same for `$ref` enums and component parameters | follow-up (F23): the link's shape is the gate's design; 0.12.1 has no marks, so nothing reads it before F23 |
| C4 | contract-keeper | MINOR | drop-backend's "not marked, but its `$ref` target is" not ported: the one omission that could hide a mark | fixed in ca92bb1 (D4) |
| C5 | contract-keeper | MINOR | a property named `requestBody` went to `requestBodies` | fixed in ca92bb1 |
| C6 | contract-keeper | MINOR | `contracts/SYNC.md:9` says the sync regenerates two files (now three) | follow-up: the file is edit-guarded (PM or owner) |
| S1 | spec-verifier | MINOR | plan's AC→tests names didn't match the tests | fixed in ca92bb1 |

Notes (no decision needed):
- contract-keeper: one table per kind, so F23's `isImplemented` needs the kind as well as the key (the fixture's
  `ws:round.tick` is both a message and a property).
- quality: we parse YAML 1.2 (`yaml`), drop-backend PyYAML 1.1: an unquoted `yes/no/on/off` or a `<<:` merge key would
  read differently. None in 0.13.1.
- Both: `.claude/hooks/session-start.mjs:103` has the same default-source bug (plan D6).
- The fixes in ca92bb1 were not re-reviewed (MINORs only); each is proven by its test above.

## Gaps
- AC2's cross-check against drop-backend's `contract_marks` is a hand run (scratch scripts, drop-backend's venv), not a
  test: nothing re-runs it when either side changes. F23's sync should re-run it.
- Marks reached through a `$ref` (C1) are listed at their component only.
- Size: compared with F22b's report, not re-measured on main; four routes read +0.01 kB. The file is in no bundle.
- Lane load (BACKLOG, from F20d): lane A's F21a was in flight; whether its checks overlapped mine isn't known. No test
  timed out or retried in either `pnpm verify`.

## What changed
- `pnpm contract:sync` checks the contract's `x-implemented`, `x-unimplemented-values` and `x-pending` marks as
  drop-backend does (one rule not mirrored, one stricter: plan D3, D4) and writes `packages/api/src/implemented.gen.ts`:
  eleven `as const` tables keyed as F23 looks them up, and the pending list. `--check-generated` covers it.
- On 0.12.1 every table is empty. On drop-backend's 0.13.1 the tables hold exactly what its `contract_marks` lists.
- With `CONTRACTS_SRC` unset the sync reads `../drop-backend/contracts` next to the main checkout, also from a
  `.claude/worktrees/…` checkout (was: exit 2).
- A fixture contract (`scripts/fixtures/contract-marks/`) with a mark of each kind and place; 44 tests in the file.

## Deviations from the design
- No frames (no UI).
- From the spec's "as drop-backend's check does": drop-backend's "a marked property can't be required" is not mirrored
  (it guards its implemented view and hides no mark), and an inline marked oneOf/anyOf entry is refused where
  drop-backend accepts it but lists nothing (D3, D4). 0.13.1 passes both.
- A path-level parameter's marks are listed per operation (D2), where drop-backend's CHANGELOG lists them once.

## Contract requests
None.

## Follow-ups
- **F23 (contract-keeper C1):** link the marks reached through a `$ref` to the operations that use them: a `$ref`
  request body (0.13.1: `PATCH /me/preferences` → `PreferencesPatch`, whose `homeChecklistHidden` is B22 and which F26
  sends), a `$ref` enum, a component parameter. Either an operation → body-schema table or `<op> body.<field>` entries
  in `implemented.gen.ts`; F23's `owns` needs `scripts/sync-contracts.mjs` for it.
- **F23 planning:** `isImplemented` needs the table (kind) as well as the key; re-run AC2's cross-check at the sync;
  YAML 1.1/1.2 parse differences (none in 0.13.1).
- **PM / owner (guarded files):** `contracts/SYNC.md:9` should name the third generated file;
  `.claude/hooks/session-start.mjs:103` has the same worktree default-source bug (BACKLOG row at line 395).
- **PM (board):** tick the BACKLOG row "F22c — from a worktree…" (lines 352–354); the F22 parent goes `done` with
  F22c (F22a, F22b done); `docs/tasks/F22/spec.md:82–83` has the stale guard note F22c's spec fixed.
