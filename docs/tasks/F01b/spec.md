---
id: F01b
title: "Split from F01: contract sync, API client and MSW"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F01a]
frames: []
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F01b — Contract sync, API client and MSW

**Design frames:** —  
**Depends on:** F01a  
**Read first:** CLAUDE.md, docs/tasks/F01/spec.md, docs/tasks/F01/plan.md, contracts/SYNC.md, contracts/openapi.yaml,
contracts/ws-events.schema.json, ADR-F02

## Goal
The frontend speaks exactly the backend's contract: types generated from it, one typed client that adds
auth and idempotency keys and maps problems to error codes, and contract-true mocks so every later task
runs without the backend.

## Scope
- `pnpm contract:sync` (`scripts/sync-contracts.mjs`) as in the F01 spec, plus `--check` (exit non-zero on
  drift, write nothing). Generates `packages/api/src/schema.d.ts` (openapi-typescript) and
  `packages/live/src/ws-types.ts` (json-schema-to-typescript).
- `packages/api`: `createApiClient({ baseUrl, getToken })` with openapi-fetch, auth middleware,
  `Idempotency-Key` helper, `toProblem()` mapping problem+json to a typed error with `code`.
- MSW: handlers for every user-facing operation F02–F10 call (not webhooks or admin), fixtures typed from
  the contract and matching the design sample data (Galaxy A17, LG 55" TV, balance ETB 85, 2 free bids,
  Selam_42…), per-test overrides for each error code; `NEXT_PUBLIC_API_MODE=mock|live`. Where the handlers
  and fixtures live (KICKOFF §3 says `e2e/`; apps can't import `e2e/`) is decided in this task's plan.

Out (do not build here): query hooks per feature (their tasks), `packages/live` behaviour (F05), session
(F02).

## Acceptance criteria
1. `pnpm contract:sync` copies from `CONTRACTS_SRC` (default `../drop-backend/contracts`), writes
   `contracts/VERSION` from `info.version`, regenerates both type files, and fails if the new VERSION is
   lower; `--check` reports drift without writing.
2. Changing a field in the contract breaks typecheck where it is used — proved with a modified copy of the
   contract passed as `CONTRACTS_SRC`, never by editing `contracts/`.
3. The client sends the bearer token, sends the caller's `Idempotency-Key` and reuses it on a retry, and
   `toProblem()` returns a typed `code` (with `shortfallSantim`, `lateByMs`, `breakUntil` where the contract
   defines them).
4. Every MSW fixture validates against its contract schema; every user-facing operation has a handler.
5. `NEXT_PUBLIC_API_MODE=mock` starts the MSW worker in the browser; a `live` build contains no MSW code
   and no worker file.
6. `pnpm verify` is green on a fresh clone.

## Notes
Split from F01 on 19 Nov 2026 (`docs/tasks/F01/plan.md`, Sub-tasks).
