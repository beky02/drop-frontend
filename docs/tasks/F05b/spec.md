---
id: F05b
title: "Split from F05: fake live server and mini-app wiring"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F05a]
frames: []
touches_money: false # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (mock ticket URL, the fake server's messages)
touches_security: true # true → security-reviewer (new `ws` dependency, the live build stays free of the fake)
---
# F05b — fake live server and mini-app wiring

**Design frames:** —  
**Depends on:** F05a  
**Read first:** CLAUDE.md, docs/tasks/F05/plan.md, docs/tasks/F05a/spec.md and report.md, packages/live/README.md,
packages/api/README.md (Mocks, `liveUrl`), apps/miniapp/src/lib/README.md, playwright.config.ts

## Goal
The live socket works end to end in a browser on the mock build and in `pnpm dev`: the mini-app's live client gets a
ticket from the MSW mock, connects to a real local fake WS server that replays F05a's scripted sequences, and the
next tasks (F06 live room, F07 waiting room) can drive it from Playwright.

## Scope
- `e2e/fake-live-server.ts`: a `ws` server on loopback replaying `@drop/live/testing` scripts (snapshot, gap,
  duplicate, disconnect, silence) with auto-`pong` and a control API Playwright can call (load a script, push a
  message, drop or silence sockets).
- Mock tickets point at it (`createMockApi({ liveUrl })`) in `pnpm dev`, the mock build's e2e and `pnpm screens`; it
  starts with `pnpm dev` and Playwright's `webServer`.
- Mini-app: `src/lib/live.ts` (`createLiveClient({ api })`; `@drop/live/validate` in development only),
  `LiveProvider` in `app/providers.tsx`, `onSnapshot` → refetch `GET /drops/{id}/me` and `GET /wallet` (contract
  request 005's stopgap).
- The live build carries neither the fake server's URL nor ajv nor the validator (mock-free check, size-limit).

Out (do not build here): the live room and waiting room screens (F06, F07).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. The F05a client in Node, on the real fake server: the `gap` script sends one resubscribe and ends in the correct
   state; the `disconnect` script goes `stale` within 3 s and `live` again with a fresh snapshot.
2. In the mock build in a browser (Playwright), the mini-app's live client connects with a mock ticket, subscribes
   and goes `live`; a dropped socket shows `stale`, then `live` again.
3. The live build has no fake server URL, no ajv and no validator; size-limit stays within budget (figure recorded).

## Notes
Split from F05 at its plan gate (21 Nov 2026). F05a's in-memory fake and scripts are the source; this task only puts
them on a real socket.
