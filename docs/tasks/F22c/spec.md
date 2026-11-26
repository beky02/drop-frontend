---
id: F22c
title: "The x-implemented gate: the contract's marks as tables"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20a]
lane: B # or the free lane: it shares no file with F22a or F22b
backend: [] # nothing: a generator run on 0.12.1 (no marks)
owns: [scripts/sync-contracts.mjs, scripts/sync-contracts.test.mjs, scripts/fixtures/contract-marks/**,
  packages/api/src/implemented.gen.ts]
frames: []
touches_money: false
touches_live: false
touches_ui: false
touches_api: true # contract-keeper: the marks are read as drop-backend writes them
touches_security: false
---
# F22c — The `x-implemented` gate: the contract's marks as tables

**Design frames:** none  
**Depends on:** F20a  
**Read first:** docs/tasks/F22/spec.md (the parent), docs/v2/backend-discussion.md §1 (the marks),
`../drop-backend/docs/v2-joint-plan.md` §4, `../drop-backend/contracts/openapi.yaml` `info.description` (the three
marks), `../drop-backend/tools/contract_marks.py` (`_markable`, `validate`: where marks may sit), `contracts/SYNC.md`,
`scripts/sync-contracts.mjs` and its test.

## Goal
Every task can ask, from the synced contract itself, whether the real server has built an operation, field or
parameter yet. Nothing a user sees changes: 0.12.1 has no marks.

## Scope
- `scripts/sync-contracts.mjs` also writes `packages/api/src/implemented.gen.ts` from the synced `openapi.yaml` and
  `ws-events.schema.json`, as `as const` tables, one per kind, keyed the way F23 looks them up
  (`"GET /drops/{dropId}/bids"`, `"DropSummary.code"`, `"GET /drops/{dropId}/bids?order"`, `"ws:lobby"`,
  `"ErrorCode.ENTRY_FEE_ACK_REQUIRED"`), each with its `x-task`:
  - every `x-implemented: false` where drop-backend's `_markable` allows it (contract_marks.py at c41e52f): an
    operation (`paths.<path>.<method>`), a child of `properties`, `$defs`, `schemas` or `responses` (so a whole
    schema, a response, a property at any depth, a WS message or a WS `$defs` entry that isn't a message), a
    `requestBody`, or an entry of `parameters` (query, path or header; operation- or path-level), `oneOf` or `anyOf`.
    Inside a marked node nothing more is listed; a marked `oneOf` entry stands for its `$def` (keyed by the message's
    `type` const, e.g. `ws:lobby.tick`);
  - every `x-unimplemented-values` enum value (each must be in its enum);
  - every `x-pending` entry (task and change), wherever it sits, for docs only.
  An `x-implemented` anywhere else, an `x-task` without it, or a bad task id fails the sync, as drop-backend's check
  does. `--check-generated` (in `pnpm check`) covers the file. The output is Prettier-clean, so `.prettierignore`
  needs no line.
- 0.12.1 has no marks, so the generated tables are empty: everything implemented.

Out (do not build here):
- Reading the marks at runtime (F23), syncing 0.13.x (F23), mocks and queries (F22a, F22b).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `sync-contracts.test.mjs`: on `scripts/fixtures/contract-marks/` (a YAML and a WS schema with one mark of each
   kind and place above, nested ones, a marked node with marks inside it, an enum value, a pending entry and a
   misplaced mark), the generator writes the expected tables and refuses the misplaced mark; on today's `contracts/`
   it writes empty tables; `--check-generated` fails when the file is stale.
2. Run on a copy of drop-backend's 0.13.1 (c41e52f, read-only, report only), the tables hold what
   `python -m tools.contract_marks` lists (the project-lead counted, at scope: 79 OpenAPI `x-implemented` marks, 19
   enum values, 38 pending; WS 3 defs, 7 properties, 5 pending).
3. `pnpm verify` passes; size-limit unchanged (nothing imports the file yet).
4. With `CONTRACTS_SRC` unset, the default source is `../drop-backend/contracts` next to the main checkout, also from a
   linked worktree: `sync-contracts.test.mjs` on a temp repo with `git worktree add`; in this task's worktree
   `pnpm contract:sync --check` exits 1 (drift against drop-backend's 0.13.1), not 2.

## Notes
- Split from F22 on 25 Nov 2026 (project-lead scope; ~1 h). The parent's mark list was narrower than drop-backend's
  `_markable` (whole schemas, a whole request body, nested properties, non-message `$defs` and `lobby.tick` were
  missing), so a 0.13.x sync would have failed: the spec follows drop-backend, which owns the marks.
- The marks' labels in drop-backend's CHANGELOG (`GET /drops/{dropId}/bids ?order`, `WS lobby`) are its own; the
  tables use the parent's keys, one table per kind so a WS message and a WS property never collide.
- `implemented.gen.ts` is generated, and denied by the edit guard (`.claude/hooks/protect-files.mjs`, in worktrees too
  since `3bc3a6d`): only the sync script ever writes it.
- Folded in at the plan gate (project-lead scope, 26 Nov 2026): the BACKLOG row "from a worktree, the default
  `../drop-backend/contracts` resolves from the worktree, so `pnpm contract:sync --check` exits 2" (AC4).
