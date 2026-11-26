# F22c — The `x-implemented` gate: the contract's marks as tables: plan

**Auto-approved** (chain mode, lane B, `/task F22c auto`; the owner's answers up front: none needed). Project-lead
scope: READY, M (~1–1.5 h), no split (if it runs long, the worktree default goes first). Backlog row taken: BACKLOG
"From F22a" › the worktree default (lines 352–354), as AC4. Expected panel: spec-verifier, quality-reviewer,
contract-keeper.

## Understanding
drop-backend's 0.13.x contract marks what the real server hasn't built yet: `x-implemented: false` + `x-task`,
`x-unimplemented-values` on enums and `x-pending` on what changes later (`tools/contract_marks.py`). F23 needs to ask
"is this built?" for an operation, a body field, a query parameter or an enum value without parsing the YAML at run
time. So `pnpm contract:sync` also writes `packages/api/src/implemented.gen.ts`: one `as const` table per kind, key →
task, plus the pending list, checked the way drop-backend checks the marks, and covered by `--check-generated`. On our
0.12.1 every table is empty. Separately, the default contract source (`../drop-backend/contracts`) is resolved from
the main checkout, so the sync works from a `.claude/worktrees/…` checkout, where F23 will run it.

## Doc conflicts and decisions
No doc conflict. The planner's calls, none of them a product rule:
- **D1. Keys.** A key names where the mark sits, one table per kind so keys of different kinds never collide (a WS
  message `lobby.tick` and a property `tick` of a message `lobby`). Head + tail:
  - heads: an operation `GET /drops/{dropId}/bids`; its response `… 401`; its body `… body`; a parameter `…?order`
    (query), `… path:dropId`, `… header:Name`, `… cookie:name` (a `$ref` parameter is resolved for its name); a
    component schema `DropSummary`; another component `#/components/responses/Name`; a WS `$defs` entry `ws:<its type
    const, else its name>` (`ws:lobby.tick`, `ws:lobbyFields`); anything else its JSON pointer (`#/…`, `ws:#/…`).
  - tail: `.name` per `properties` level, `[]` per `items`; `content/<type>`, `schema` and `allOf`/`oneOf`/`anyOf`
    indexes are dropped (as drop-backend's labels do); any other step stays as `/step`.
  - an enum value: `<its node's key>.<VALUE>` (`ErrorCode.ENTRY_FEE_ACK_REQUIRED`, `Problem.reason.TOO_SHORT`).
  - tables: `operations`, `responses`, `requestBodies`, `parameters`, `schemas` (a whole schema or an OpenAPI `$defs`
    entry), `properties`, `values`; `wsMessages`, `wsDefs` (a `$defs` entry without a type const), `wsProperties`,
    `wsValues`; and `PENDING`, a list of `{ at, task, change }` (`at` is the key; the roots are `openapi.yaml` and
    `ws-events.schema.json`). Keys are sorted (code-unit order) so a patch sync's diff is the marks it removed.
- **D2. A path-level parameter** is listed under each operation of its path (`GET /x?p`, `DELETE /x?p`), as F23 looks
  it up, except an operation that is itself marked (listed whole) or declares its own parameter of that name and `in`
  (OpenAPI: the operation's wins). So are an enum value and a pending entry on it (review Q1/C2: `GET /x?p.VALUE`).
- **D3. Two marks with one key** (e.g. a property marked in two `allOf` parts) are one entry when they name the same
  task, as drop-backend lists both (review Q2/C3); with different tasks they fail the sync, naming both pointers. A marked
  `oneOf`/`anyOf` entry stands for its `$def` and isn't listed; drop-backend accepts one without a `$ref` and lists
  nothing for it, so the gate couldn't see it: **we refuse a marked entry without a `$ref`** (stricter than
  drop-backend on this one point; 0.13.1 has none, AC2 proves it passes). A marked parameter without a name or `in`, or
  whose `$ref` doesn't resolve, fails too (invalid OpenAPI). Every problem is collected and reported in one refusal.
- **D4. Checks mirrored** from `_check` (the lead's suggestion): `x-implemented` other than `false`; a mark where
  `_markable` refuses it; a bad `x-task` (`^B\d{2}[a-z]?$`); `x-task` without the mark; `x-unimplemented-values` not a
  mapping, a value not in its enum, a bad task; an `x-pending` entry without a task or a change; a marked `oneOf`/`anyOf`
  entry whose `$ref` isn't marked; an unmarked `$ref` (outside a marked node) to a marked target (review C4: it would
  read as built). **Not mirrored:** "a marked property can't be required" (also across `allOf`): it keeps drop-backend's
  implemented view valid and hides no mark; its CI runs it. The messages are drop-backend's.
- **D5. The output is formatted by Prettier** with the repo's `.prettierrc` (resolved from this repo, not `--root`, so
  a temp workspace writes the same bytes; the tailwind plugin is dropped: the file has no classes). `.prettierignore`
  stays as it is.
- **D6. The worktree default** (AC4): with `CONTRACTS_SRC` unset, `git rev-parse --path-format=absolute --show-toplevel
  --git-common-dir` at the root; when the root is a checkout's top level and the common dir is a `.git` folder, the
  default is `../drop-backend/contracts` next to that folder's parent (the main checkout), else next to the root as
  today (the tests' temp copies). Fixed arguments, no shell. `contracts/SYNC.md` is not touched (the guard denies it).
  The session-start hook has the same bug (`.claude/hooks/session-start.mjs:103`): a note for the PM, `.claude/` asks
  first.
- **D7. The fixture's misplaced marks are edits made by the test** (a table of cases), so the fixture files stay a
  valid contract; drop-backend's own checker is also run over the fixture by hand (report only) to prove the fixture
  is one drop-backend would write.
- **Assumptions:** we stay on 0.12.1 (no `pnpm contract:sync` that changes `contracts/`; a bare sync from this worktree
  would now copy 0.13.1, so only `--check`, `--check-generated` and `CONTRACTS_SRC=contracts` are run). AC2 runs on a
  scratch copy of drop-backend `c41e52f` (`contracts/` and `contract_marks.py` unchanged up to its main `abbbabd`).

## Design
No API call, query, handler, screen, idempotency key, ETB amount or i18n key: a build-time generator.
- `scripts/sync-contracts.mjs`:
  - `GENERATED.marks = "packages/api/src/implemented.gen.ts"`; `generatedFrom()` reads the marks first (a bad mark
    fails before anything is generated or written), then the two type files and `implemented.gen.ts`.
  - `markProblems(doc, file)`: the D4 checks (a port of `_check`/`_markable`).
  - `readMarks(openapiDoc, wsDoc)`: throws on problems or a D3 case; returns `{ tables, pending, found }` (`found`
    keeps each mark's JSON pointer, for the AC2 cross-check). Collection follows `_collect`: nothing inside a marked
    node, marked `oneOf`/`anyOf` entries skipped.
  - `generateMarks(openapiText, wsText, version)`: the banner, a doc comment per table with its key format, Prettier.
  - `defaultSource(root)` (D6); the header comment and the "not found" message say where the default looks.
- `packages/api/src/implemented.gen.ts`: written by `CONTRACTS_SRC=contracts pnpm contract:sync` (0.12.1: every table
  empty). Nothing imports it (F23 does).

## Screens and states
None (no UI).

## Files
- `scripts/sync-contracts.mjs` — the marks checker and generator, the third generated file, the worktree default.
- `scripts/sync-contracts.test.mjs` — AC1 and AC4 tests.
- `scripts/fixtures/contract-marks/openapi.yaml` — a small contract with a mark of each kind and place (new).
- `scripts/fixtures/contract-marks/ws-events.schema.json` — the WS side (new).
- `packages/api/src/implemented.gen.ts` — generated, empty tables on 0.12.1 (new; written by the script only).
- `docs/tasks/F22c/{spec,plan,report}.md` — status, the stale Notes bullet, AC4 (lane mode: the spec, not the README).

## Acceptance criteria → tests
| AC | Test (file › name) | How it proves it |
|---|---|---|
| 1 | `sync-contracts.test.mjs` › "the contract's marks: implemented.gen.ts (F22c AC 1)" › "lists every mark of the fixture in its table, keyed as F23 looks it up" | `readMarks` on the fixture equals the expected tables and pending list exactly (each kind and place, nested, marks inside a marked node absent, enum values, path-level expansion and override, `ws:` message vs property) |
| 1 | › "writes them as `as const` tables, Prettier-clean" | the generated text, transpiled and run, equals the tables; banner and version; `prettier.check` with the repo's config |
| 1 | › "keeps one entry for two marks with one key and one task, as drop-backend lists both" | D3 |
| 1 | › "refuses %s, naming where it sits" (`REFUSED`, one per case) | each D3/D4 case throws, naming the pointer; two problems in one refusal |
| 1 | › "a refused mark fails the sync and writes nothing" | the script exits 1 on a source with a misplaced mark, workspace unchanged |
| 1 | › "on today's contracts/ every table is empty, and so is the committed file" | `readMarks` on the repo's `contracts/` → all empty; the committed file equals the generator's output |
| 1 | › "a mark synced from CONTRACTS_SRC lands in implemented.gen.ts; --check-generated holds it" | end to end on a copy of the repo contract with marks added; a stale `implemented.gen.ts` makes `--check-generated` exit 1 and is named |
| 2 | report only | `readMarks` on drop-backend `c41e52f`: same pointers and tasks as `contract_marks.marks()` (79/19/38 OpenAPI, 10/5 WS) |
| 3 | `pnpm verify`, `pnpm size` | green; size-limit figures equal F22b's (nothing imports the file) |
| 4 | › "where the contract comes from" › "from a linked worktree, defaults to ../drop-backend/contracts next to the main checkout" | temp repo + `git worktree add`; also the main checkout as a git repo; plus `pnpm contract:sync --check` here exits 1, not 2 (report) |

## Risks
- **Contract (the only area):** a checker stricter than drop-backend's would make F23's sync fail. Covered by AC2 (0.13.1
  passes, same marks) and by D3/D4 written down for contract-keeper. A looser one would let a bad mark through:
  drop-backend's CI runs the full check first.
- **Keys F23 can't use:** D1's formats are in the file's doc comments; contract-keeper reviews them against F23's spec.
- **Accidental 0.13.1 sync** from this worktree once the default works: never run a bare sync here (Assumptions).
- Money, live/clock, privacy, accessibility, bundle: not touched (nothing imports the file; AC3).

## Out of scope
- Reading the marks at run time, the live-mode gate, the 0.13.x sync (F23); the session-start hook's path (`.claude/`,
  a note for the PM); `contracts/SYNC.md` (guarded); drop-backend's `required`/`$ref` view checks (D4).

## Sub-tasks
None.
