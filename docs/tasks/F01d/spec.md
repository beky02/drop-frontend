---
id: F01d
title: "Split from F01c: API mode and the mock-free live build"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F01c]
frames: []
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F01d — API mode and the mock-free live build

**Design frames:** —  
**Depends on:** F01c  
**Read first:** CLAUDE.md, docs/tasks/F01c/spec.md, docs/tasks/F01c/plan.md (Part 2), ADR-F01, ADR-F02,
`packages/api/README.md` (mocks)

## Goal
The mini-app runs on F01c's mocks in the browser whenever it isn't pointed at drop-backend, and a production
build provably ships none of them: `pnpm dev` and the e2e/screenshot builds answer every request from the MSW
worker, while a live build contains no MSW code and no worker file.

## Scope
- `NEXT_PUBLIC_API_MODE=mock|live`: unset is `mock` for `next dev` and `live` for `next build`; any other value
  fails the build. The worker file (`mockServiceWorker.js`) only in mock builds.
- `@drop/api/mocks/browser`: start the worker on F01c's handlers; overrides a test chooses (before load or at
  runtime) apply.
- The mini-app's API client (`apps/miniapp/src/lib/api.ts`) waits for the worker before its first request; the
  mocks are imported only in mock mode.
- Gates: a mock-free check on the live build (and the reverse check on a mock build); `pnpm verify` builds live
  (static guard, mock-free, size) and mock (e2e); `pnpm screens` builds mock.

Out (do not build here): session and `getToken` (F02), the fake WS server (F05), mock state across reloads
(F04/F07), admin mocks (F11), the production base URL and HTTPS rule (F12).

## Acceptance criteria
1. `NEXT_PUBLIC_API_MODE=mock` starts the MSW worker in the browser (Playwright: a request from the page is
   answered by the mock, and an override chosen by the test applies); the client waits for the worker before its
   first request.
2. A `live` build contains no MSW code and no worker file (the mock-free check passes on it and fails on a mock
   build); unset resolves to `mock` for `next dev` and `live` for `next build`.
3. `pnpm verify` is green on a fresh clone.

## Notes
Split from F01c at its plan gate (`docs/tasks/F01c/plan.md`, Sub-tasks): F01c spec AC 2 lands here. Starting
design: F01c plan, Part 2.
