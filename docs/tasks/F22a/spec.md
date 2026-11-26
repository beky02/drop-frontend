---
id: F22a
title: "Mocks per area"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20a]
lane: B
backend: [] # nothing: a move on contract 0.12.1
owns: [packages/api/src/mocks/**]
frames: []
touches_money: true # a move, but the join, bid and wallet handlers share one balance across three areas: money-reviewer checks it
touches_live: false
touches_ui: false
touches_api: true # contract-keeper: the mocks still answer the contract
touches_security: false
---
# F22a — Mocks per area

**Design frames:** none  
**Depends on:** F20a (ports per checkout, the e2e glob)  
**Read first:** docs/tasks/F22/spec.md (the parent), CLAUDE.md (Boundaries), docs/v2/plan.md §3–§4,
`packages/api/src/mocks/{handlers,store,fixtures,operations,scenarios,respond,index}.ts`,
`packages/api/src/mocks/contract.test.ts` (`REQUESTS`), the paths of `../drop-backend/contracts/openapi.yaml` 0.13.1
(for the path → area rule only; no sync here).

## Goal
Every V2 task adds its mock answers in its own area's files, so two lanes never edit the same mock file. Nothing a
user or a test sees changes.

## Scope
- **Areas:** `auth`, `me`, `drops`, `join` (`/drops/{dropId}/registrations`, `GET /drops/{dropId}/me`), `bids`,
  `wallet`, `awards`, `support`, `live`, `public`; and empty files now for the areas 0.13.0 adds: `config`,
  `winners`, `notifications`. `join` is split from `drops` so F26 (lists) and F27 (detail, join) never share a file.
- **Path → area** (`areas/index.ts`, first match wins; it already covers 0.13.1's paths, so F23 doesn't edit it):
  `/drops/{dropId}/registrations`, `/drops/{dropId}/me` → join; `/drops/{dropId}/bids` → bids; `/drops…` → drops
  (the detail, `/result`, `/share`, `/by-code`); `/me/notifications…` → notifications; `/me…` → me; `/auth…`,
  `/handles…` → auth; `/wallet…` → wallet; `/awards…` → awards; `/winners` → winners; `/support…` → support;
  `/live…` → live; `/public…` → public; `/config` → config.
- **Files:** `packages/api/src/mocks/areas/<area>/` holds that area's `operations.ts` (its `OPERATIONS` rows),
  `fixtures.ts`, `store.ts` (its slice of `createMockDb` and its counters), `handlers.ts` and `requests.ts` (its
  `REQUESTS` rows from `contract.test.ts`). `areas/index.ts` lists all 13, empty ones included; the composers list all
  13 too, so a later task never edits a shared file to add an answer.
- `handlers.ts`, `store.ts`, `fixtures.ts` and `operations.ts` stay as the composing modules with today's exports
  (`createHandlers`, `createMockDb`, `closeDrop`, `myDropState`, `book`, `FIXTURE_IDS`, `OPERATIONS`…), so every
  importer and test is unchanged. `respond.ts`, `scenarios.ts`, `chain.ts`, `browser*.ts`, `node.ts` stay shared.

Out (do not build here):
- Queries per area and the abort signal (F22b), the `x-implemented` generator (F22c).
- Syncing 0.13.x (F23), any new handler, fixture field or answer; changing what any handler answers.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Every existing test passes with no test file changed except `contract.test.ts`, whose `REQUESTS` rows move to the
   areas (`git diff --stat` on `*.test.*` in report.md); "every user-facing operation in openapi.yaml has a handler,
   and no other" still passes and its operation count (27) is unchanged.
2. `areas.test.ts`: the 13 areas are listed and each has its five files; every `OPERATIONS` row, handler and
   `REQUESTS` row sits in the area its path belongs to, and the composed tables are exactly the areas' rows, none in
   two areas; no two areas' fixtures, store slices or counters share a name; the path → area rule maps every
   user-facing path of 0.13.1 as the Scope says.
3. The move changes nothing: the mock's whole state at a fixed clock, `OPERATIONS`, `SCENARIOS`, `WRITES` and the
   handlers' routes are identical before and after (a snapshot diff in report.md).
4. `pnpm verify` passes; size-limit unchanged (the mocks stay out of the live build: `api-mode.mjs check`).

## Notes
- Split from F22 on 25 Nov 2026 (project-lead scope: ~3 h as one task, L; this part ~1.5 h).
