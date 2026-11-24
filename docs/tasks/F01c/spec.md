---
id: F01c
title: "Split from F01b: MSW mocks"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F01b]
frames: []
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F01c — MSW mocks

> **Superseded in part (24 Nov 2026):** paid bids only — free bid tokens were removed ([ADR-F09](../../decisions/ADR-F09-paid-bids-only.md)); [F13](../F13/spec.md) takes the free-bid parts below out of the code. Kept as history.

**Design frames:** —  
**Depends on:** F01b  
**Read first:** CLAUDE.md, docs/tasks/F01b/spec.md, docs/tasks/F01b/plan.md (Part 2), contracts/openapi.yaml,
ADR-F02

## Goal
Contract-true mocks so every later task runs without the backend: one set of MSW handlers, typed from the
contract and matching the design's sample data, used by Vitest, Playwright and the mini-app in mock mode — and
a live build that provably contains none of it.

## Scope
- MSW handlers in `packages/api/src/mocks/` (`@drop/api/mocks`, `/mocks/browser`, `/mocks/node`; decided in
  F01b's plan) for every user-facing operation F02–F10 call (not webhooks or admin), with fixtures typed from the
  contract and matching the design sample data (Galaxy A17, LG 55" TV, balance ETB 85, 2 free bids,
  Selam_42…), a small in-memory state, idempotent replay by key, a request log, and per-test overrides for each
  error code the contract declares.
- ~~`NEXT_PUBLIC_API_MODE=mock|live`: unset is `mock` for `next dev` and `live` for `next build`; the worker file
  only in mock builds; the client waits for the worker before its first request.~~ → [F01d](../F01d/spec.md).
- ~~Gates: a mock-free check on the live build; `pnpm verify` builds live (guard, mock-free, size) and mock (e2e);
  `pnpm screens` builds mock.~~ → [F01d](../F01d/spec.md) (split at the plan gate, 20 Nov 2026).

Out (do not build here): per-feature query hooks and the scenarios only one feature needs (their tasks), the
fake WS server (F05), session (F02), persisting mock state across reloads (F04/F07 if the telebirr return needs
it).

## Acceptance criteria
1. Every MSW fixture, and the response of every handler and every error override, validates against the
   schema its contract operation declares; every user-facing operation has a handler (checked against
   `openapi.yaml`).
2. ~~`NEXT_PUBLIC_API_MODE=mock` starts the MSW worker in the browser (Playwright: a request from the page is
   answered by the mock, and an override chosen by the test applies); a `live` build contains no MSW code and no
   worker file.~~ → F01d AC 1, 2.
3. `pnpm verify` is green on a fresh clone.

## Notes
Split from F01b on 19 Nov 2026 (`docs/tasks/F01b/plan.md`, Sub-tasks). F01 spec AC 4 and AC 5 of F01b's spec
land here. Split again at the plan gate on 20 Nov 2026: the API mode, the browser worker and the mock-free gate
(AC 2) are [F01d](../F01d/spec.md) (`plan.md`, Sub-tasks).
