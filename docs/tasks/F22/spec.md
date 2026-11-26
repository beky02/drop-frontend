---
id: F22
title: "Mocks and queries per area, the x-implemented gate"
status: done # todo → in_progress → planned → verifying → done | blocked | superseded (parent: open while a split is)
depends_on: [F20a]
lane: B
backend: [] # nothing: a move, and a generator run on 0.12.1 (no marks)
owns: [] # the splits own every file: F22a (mocks), F22b (queries), F22c (the marks)
frames: []
touches_money: true # union of the splits: F22a moves the join, bid and wallet handlers
touches_live: false
touches_ui: false
touches_api: true # contract-keeper: the mocks still answer the contract; the marks are read as drop-backend writes them
touches_security: false
---
# F22 — Mocks and queries per area, the `x-implemented` gate

**Design frames:** none  
**Depends on:** F20a (ports per checkout, the e2e glob)  
**Split:** into F22a (mocks per area: Scope "Areas" and "Mocks", AC1, AC2, AC5), F22b (queries per area and the abort
signal: "Queries", "Abort", AC1 for queries.test.ts, AC3) and F22c (the marks: "The marks", AC4) on 25 Nov 2026
(project-lead scope: ~3 h, L, as one task). No file is owned by two of them. F22c's spec corrects "The marks" below:
marks sit wherever drop-backend's `tools/contract_marks.py` `_markable` allows (whole schemas, request bodies, nested
properties and non-message `$defs` too), and `x-pending` anywhere. Each split carries its own verify and size-limit AC
(F22b's records the few bytes its signals add). `packages/api/package.json` (in the old `owns:`) is F22b's, though no
split needs it today. The parent is done when all three are.  
**Read first:** CLAUDE.md (Boundaries; `packages/api` is generated), docs/v2/plan.md §3–§4, docs/v2/backend-discussion.md
§1 (the marks), `../drop-backend/docs/v2-joint-plan.md` §4, `../drop-backend/contracts/openapi.yaml` `info.description`
(the three marks) and `../drop-backend/tools/contract_marks.py` (where marks may sit), docs/tasks/F04f/spec.md (A5),
`packages/api/src/mocks/{handlers,store,fixtures,operations,scenarios,respond,index}.ts`,
`packages/api/src/mocks/contract.test.ts` (`REQUESTS`), `packages/api/src/queries.ts`, `scripts/sync-contracts.mjs`.

## Goal
Every V2 task adds its mock answers and queries in its own area's files, so two lanes never edit the same mock file,
and every task can ask, from the synced contract itself, whether the real server has built an operation, field or
parameter yet. Nothing a user sees changes.

## Scope
- **Areas:** `auth`, `me`, `drops`, `join` (`/drops/{dropId}/registrations`, `GET /drops/{dropId}/me`), `bids`,
  `wallet`, `awards`, `support`, `live`, `public`; and empty files now for the areas 0.13.0 adds: `config`,
  `winners`, `notifications`. `join` is split from `drops` so F26 (lists) and F27 (detail, join) never share a file.
- **Mocks:** `packages/api/src/mocks/areas/<area>/` holds that area's `operations.ts` (its `OPERATIONS` rows),
  `fixtures.ts`, `store.ts` (its slice of `createMockDb`), `handlers.ts` and `requests.ts` (its `REQUESTS` rows from
  `contract.test.ts`). `areas/index.ts` lists all 13, empty ones included, so a later task never edits it.
  `handlers.ts`, `store.ts`, `fixtures.ts` and `operations.ts` stay as the composing modules with today's exports
  (`createHandlers`, `createMockDb`, `closeDrop`, `myDropState`, `book`, `FIXTURE_IDS`, `OPERATIONS`…), so every
  importer and test is unchanged. `respond.ts`, `scenarios.ts`, `chain.ts`, `browser*.ts`, `node.ts` stay shared.
- **Queries:** `packages/api/src/queries/<area>.ts` with each area's query options and its `queryKeys` part;
  `queries/keys.ts` composes `queryKeys` and keeps `isUserScopedKey`; `queries/index.ts` lists every area; `queries.ts`
  re-exports it.
- **Abort (F04f A5):** every `queryFn` takes TanStack's `signal` and passes it to openapi-fetch.
- **The marks:** `scripts/sync-contracts.mjs` also writes `packages/api/src/implemented.gen.ts` from the synced
  `openapi.yaml` and `ws-events.schema.json`: every `x-implemented: false` (with its `x-task`) on an operation, a
  response, a request body field, a query or path parameter, a response property (`Schema.field`), a WS message
  (`$defs` / `oneOf` entry) or a WS property, plus every `x-unimplemented-values` enum value, as `as const` tables keyed
  the way F23 looks them up (`"GET /drops/{dropId}/bids"`, `"DropSummary.code"`, `"GET /drops/{dropId}/bids?order"`,
  `"ws:lobby"`, `"ErrorCode.ENTRY_FEE_ACK_REQUIRED"`). `x-pending` entries are listed too (task and change), for docs
  only. A mark anywhere else fails the sync. `--check-generated` (in `pnpm check`) covers the file. 0.12.1 has no marks,
  so the generated tables are empty: everything implemented.

Out (do not build here):
- Reading the marks at runtime (F23), syncing 0.13.0 (F23), any new handler, fixture field or query.
- Changing what any handler answers.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Every existing test passes with no test file changed except the moved `REQUESTS` rows (`git diff --stat` on
   `*.test.*` in report.md); `contract.test.ts` "every user-facing operation in openapi.yaml has a handler, and no
   other" still passes and its operation count is unchanged.
2. Each area's files hold only its operations: `areas.test.ts` checks every `OPERATIONS` row, handler and `REQUESTS`
   row sits in the area its path belongs to, and that the 13 areas are listed.
3. `queries.test.ts`: for each query, cancelling it (`queryClient.cancelQueries`) aborts its request (a test per query,
   red before the change).
4. `sync-contracts.test.mjs`: on `scripts/fixtures/contract-marks/` (a YAML and a WS schema with one mark of each kind,
   an enum value, a pending entry and a misplaced mark), the generator writes the expected tables and refuses the
   misplaced mark; on today's `contracts/` it writes empty tables; `--check-generated` fails when the file is stale.
5. `pnpm verify` passes; size-limit unchanged (the mocks stay out of the live build: `api-mode.mjs check`).

## Notes
- drop-backend's 0.13.0 draft (task/B17) has three marks, not one: `x-implemented: false` + `x-task`,
  `x-unimplemented-values` and `x-pending`. The generator reads all three; F23 gates on the first two.
- `implemented.gen.ts` is generated, and denied by the edit guard (`.claude/hooks/protect-files.mjs`, in worktrees too
  since `3bc3a6d`), as `schema.d.ts` and `ws-types.ts` are.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md.
