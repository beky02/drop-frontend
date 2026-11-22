---
id: F05b
title: "Split from F05: fake live server and mini-app wiring"
status: done # todo → in_progress → planned → verifying → done | blocked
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

From F05a's review (21 Nov 2026) — settle each in this task's plan:
- **Loopback `ws:`** is off by default (SEC1): pass `allowLoopbackWs: true` only in mock mode / development, where the
  fake server is `ws://127.0.0.1:<port>`.
- **Session changes (SEC2):** the socket keeps the identity of the ticket it opened with. Call `live.close()` (or
  rebuild the client) on sign-in, sign-out and a failed refresh, or a later spectator sees the previous user's `you`.
  *Superseded by this task's plan D3 and by F05c: `close()` is final, so always rebuild the client.*
- **Validator out of the bundle (SEC4, perf):** load `@drop/live/validate` (45.7 kB gz: ajv + schema) only through a
  dynamic `import()` behind a build-time constant (development / mock); add a check on the built `out/` that fails on
  `ajv`, `ws-events`, `live.fake.test` or `mock-ticket` in a live build, and check the mock build's first load too.
  ajv compiles with `new Function`, which a CSP (TDD §8.2) blocks — dev only anyway. `validate.ts` imports the schema
  from `../../../contracts/`: the app's bundler must resolve it.
- **Ticket errors (C3):** a 503's `Retry-After` should set the minimum next delay (`toProblem` would need to expose
  it); a 401/403 on `POST /live/ticket` is retried on the backoff forever today — surface it (e.g. an `onTicketError`
  callback) and say who owns it (the session layer). Don't invent a fallback rule.
- **Hidden page (P1b):** F05a stops retrying while hidden; an open socket still pings every 2 s. Decide whether to
  close it after a grace (e.g. 30 s, enough for the top-up round trip) — the visible page reconnects and resubscribes.
- **Render rate (P2):** listeners are told on every frame; at 100+ bids/s every `useLiveDrop` consumer renders that
  often. Batch the notification to one per animation frame (setTimeout fallback), or F06 keeps `useLiveDrop` out of
  the room root. Also P3: per-frame re-arming of the stale and replace timers could become one timer each with a
  `lastFrameAt`.
- **`onSnapshot` refetch under coalescing:** merged bids count as gaps (005 #3), so in a hot final phase there can be
  ~5 snapshots a second: throttle the `GET /drops/{id}/me` + `GET /wallet` refetch per drop (e.g. once per 2–3 s, and
  skip it when a `you` came first).
