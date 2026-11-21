# F05b — plan

**Plan gate (21 Nov 2026): approved** as written (D1–D8 below).

Branch `task/F05b-fake-live-server`, on main after `contracts: sync 0.5.0` (Phase 0: the user chose "build F05b on the
current contract"; the 0.5.0 sync then landed on main first, so F05b builds on 0.5.0). `pnpm check` passes on that
base.

## Understanding

F05a's live client works only against an in-memory fake with fake timers. F05b puts the same scripted sequences on a
real local WebSocket server (`e2e/fake-live-server.ts`, `ws` on 127.0.0.1) that mock tickets point at, starts it with
`pnpm dev` and Playwright, and wires the client into the mini-app: one `LiveProvider` for the app, tickets through the
app's API client, the user's own state refetched after each snapshot (and on a cancelled or postponed drop), and the
schema validator in development and mock builds only. The live build must carry none of it. It also settles F05a's
review items: loopback `ws:`, session changes, ticket errors, a hidden page, render rate, timer churn, refetch rate.
No screen: F06 and F07 drive the socket from Playwright through the server's control API.

## Doc conflicts and decisions

**Settled by a higher source (no question)**

- TDD §6 says `?token=` and pings every 5 s. The contract says `?ticket=`, and the F05 plan gate chose pings every 2 s
  (contract request 005's stopgap). Both unchanged.
- 0.5.0 (`cancelled`, `postponed`: "Refetch GET /drops/{id}/me and the wallet"; no `you` follows). The sync commit
  leaves this to F05b, so the client gets an `onEnd(dropId, end)` callback alongside `onSnapshot`.
- `onSnapshot` refetch (005's stopgap): invalidate, never patch (frontend-patterns). `GET /drops/{id}/me` has no
  query key yet, so `queryKeys.dropMe(id) = ["drop", id, "me"]` and `dropMeQuery` are added to `packages/api` for F06
  to use. A join's `dropAll(id)` invalidation covers it too, which is right: a join changes my state in that drop.

**Decisions for the plan gate (the spec says to settle each)**

- **D1 — validator in dev and mock builds.** The spec's Scope says "development only"; its Notes say "behind a
  build-time constant (development / mock)… check the mock build's first load too". Proposed: on when
  `NODE_ENV === "development"` **or** `NEXT_PUBLIC_API_MODE === "mock"` (mock builds never ship; e2e then checks every
  fake message against the contract in a real browser). It is loaded with `import("@drop/live/validate")`, so even
  the mock build's first load stays free of ajv (checked). Messages that arrive before it loads (well under a second;
  the ticket waits for the MSW worker) are not checked. ajv's `new Function` is blocked by a CSP, but neither of
  these builds runs under one.
- **D2 — loopback `ws:` (SEC1)**: `allowLoopbackWs` is on under the same constant as D1, off in a live production
  build.
- **D3 — session changes (SEC2)**: the app's live store **rebuilds the client** (closes the old one, provides a new
  one) whenever the session **leaves a settled status** (`signed-in`, `anonymous`, `error`): sign-out, a refused
  refresh, a failed sign-in, or a sign-in after browsing anonymously. `idle` → `signing-in` → settled doesn't rebuild,
  because a ticket requested meanwhile waits for the sign-in (`getToken`). A token refresh republishes `signed-in`,
  and consent changes keep the status, so neither rebuilds. Rebuilding, not `close()`: `close()` drops every
  listener, so mounted `useLiveDrop`s would go deaf, while a new `client` prop makes them resubscribe.
- **D4 — ticket errors (C3)**: (a) `Retry-After`: the contract lets any operation answer 503 `INTERNAL` with
  `Retry-After`, and `RATE_LIMITED` already exposes `retryAfterS`. `toProblem` gains `retryAfterS` on the `UNKNOWN`
  503, and the live client waits at least that long (jitter on top) before its next attempt. (b) 401/403 on
  `POST /live/ticket`: the session layer owns them. Its `fetch` already refreshes once on a 401, and a refused
  refresh signs in again, which rebuilds the client (D3). design-spec §6 has no screen for `FORBIDDEN` (suspended
  account), so no new rule: the client keeps its capped backoff (8 s) and reports each refused ticket through a new
  `onTicketError(problem)`. The app logs the code and status only. The suspended-account screen is a follow-up for
  product (F10/F12).
- **D5 — hidden page (P1b)**: a page hidden for **30 s** closes its socket (enough for the telebirr top-up round
  trip). Nothing retries while hidden (F05a). Visible again → a new ticket, socket and `sub`. Until the snapshot
  arrives the room shows `stale` (C10) for about a second.
- **D6 — render rate (P2)**: **not batched here**. F06 takes the spec's other option, "keep `useLiveDrop` out of the
  room root", which is already in F06's spec. React already batches within a frame's task, and batching inside the
  client would change the notification contract every F05a test relies on. F06 can measure it with the real room.
- **D7 — timer churn (P3)**: **not changed**. Re-arming the stale and replace timers costs microseconds per frame,
  while the liveness rules were proven by the live-clock review. Follow-up for F12, with a low-end-device profile.
- **D8 — refetch rate**: per drop, **at most once every 2.5 s** (the first at once, the last one trailing). It is
  skipped when a `you` came after the `sub` (`onSnapshot` gets the `you` held after the snapshot as a third argument).
  A `cancelled` or `postponed` end refetches at once, whatever the throttle says (money moved, and it happens once
  per drop).

**Assumptions**

- The fake server runs on **127.0.0.1:4175** (`LOCAL_LIVE_URL = ws://127.0.0.1:4175/v1/live`, next to the existing
  `MOCK_LIVE_URL` in `@drop/api/mocks`). The browser mock worker's tickets point there by default.
- **Scopes:** one server serves parallel Playwright workers and a `pnpm dev` session. Each test picks a scope
  (`sessionStorage["drop.mocks.live"]`, `[A-Za-z0-9_-]{1,64}`, like `drop.mocks` scenarios). The worker appends
  `?scope=` to the ticket URL, and the server keeps a separate F05a `FakeLive` per scope, so one test's `drop` or
  `refuse` never touches another's sockets. No scope means `default`.
- The server **bridges** each real socket to a socket of that scope's `createFakeLive()` (F05a's code: the pongs, the
  scripts, `drop`/`refuse`/`hang`/`silence`), so both fakes behave the same. A refused connection fails the HTTP
  upgrade (503) and never opens. A server-side drop terminates the TCP socket (the browser sees 1006). Client frames
  are checked against `ClientMessage`, and a rejected one is recorded as a violation instead of crashing the server.
- Control API: `POST /control` (JSON only, so a web page can't drive it cross-site without a CORS preflight it never
  gets), `GET /state?scope=`, `GET /health`.
- Mock builds expose `window.__dropLive` (`follow(dropId)`, `view(dropId)`) for Playwright, as `__dropMocks` and
  `__dropTelebirr` do. Until F06 no screen follows a drop. The name joins the live build's banned markers.
- The server runs under **jiti** (TypeScript with extensionless imports; already in the lockfile, now a root dev
  dependency) with **`ws`** (already in the lockfile) and `@types/ws` (new, dev only). None of them is bundled.

## Design

No UI, no copy, no ETB amount, no idempotency key (`POST /live/ticket` takes none; one ticket per attempt).

**Contract → code**

| Contract | Code | Reached in tests by |
| --- | --- | --- |
| `POST /live/ticket` → `{ticket, url, expiresAt}` | unchanged F05a call through the app's `api` (session token, 401 → refresh) | MSW worker in the browser; `setupMockServer({ liveUrl })` in Node |
| `url` + `?ticket=` (`ws:` loopback in dev/mock) | `LOCAL_LIVE_URL` (+ `?scope=`) from `startMockWorker` | `e2e/fake-live-server.ts` |
| `ClientMessage` / `ServerMessage` | `FakeLive` per scope behind real sockets; `createSchemaValidator("ClientMessage")` on every client frame; `ServerMessage` on every `push` | `/state` → `received`, `violations` |
| 503 `Retry-After` (global rule) | `toProblem` → `{ code: "UNKNOWN", status: 503, retryAfterS }`; client: next delay ≥ it | `client.test.ts` |
| `cancelled` / `postponed` "refetch /me and the wallet" | `onEnd(dropId, end)` → app refetch | `client.test.ts`, `live.test.ts` |

**`e2e/fake-live-server.ts`**: `startFakeLiveServer({ port, host })` → `{ url, port, close() }` (Vitest starts it
in-process on port 0), and a CLI that starts it on 4175 (`pnpm fake-live`). Control operations `{ scope, do }`:
`play {script: "gap"|"duplicate"|"disconnect"|"silent", dropId, startedAtMs?}` (default start: 2,200 s ago, so the
story's snapshot reads "now"), `push {messages}`, `pushRaw {data}`, `drop`, `refuse {ms}`, `hang {ms}`, `silence`,
`reset`. `/state`: `connections` (ticket, state, times), `received`, `subs`, `violations`. Logs never print tickets.
`e2e/live.ts`: Playwright helpers (`scopeFor(testInfo)`, `useLiveScope(page, scope)`,
`fakeLive(request, scope).play/pushRaw/drop/refuse/silence/reset/state`, `followDrop`, `liveView`, `whenConnection`).

**packages/live** (`client.ts`): `onSnapshot(dropId, snapshot, you)`; `onEnd(dropId, end)` once per new end
(`closed`/`cancelled`/`postponed`, not on a repeat of the same one); `onTicketError(problem)` for an attempt that got
an answer; `retryAfterS` sets the minimum next delay; `LIVE_TIMING.hiddenCloseAfterMs = 30_000`.

**packages/api**: `retryAfterS` on a 503 `UNKNOWN`; `queryKeys.dropMe` + `dropMeQuery`; `LOCAL_LIVE_PORT`,
`LOCAL_LIVE_URL`; `startMockWorker({ liveUrl })` + the `drop.mocks.live` scope (`parseLiveScope` in
browser-support.ts).

**apps/miniapp**:

- `src/lib/live.tsx`:
  - `createAppLive({ api, session, refetch, createClient?, loadValidator?, devTools })` returns
    `{ getClient, subscribe, start(): stop }` (the validator starts loading in `start()`, review P1), with the D3
    rebuild rule, the D8 throttle (and a cancelled or postponed snapshot refetching at once, review S1),
    `onTicketError` → `console.warn("[live] ticket refused: CODE (status)")`, and `validate` wrapping the lazily
    loaded validator.
  - `DEV_TOOLS = NODE_ENV === "development" || NEXT_PUBLIC_API_MODE === "mock"`, inlined in this module so a live
    build folds it away.
  - `createMiniappLive(queryClient)` (made in `providers.tsx`): the app's `api` and `session`, and `refetch` =
    `refetchUserState(queryClient)`, which invalidates `queryKeys.dropMe(id)` and `queryKeys.wallet`.
  - `AppLiveProvider({ live })`:
    `useSyncExternalStore` on the store renders `<LiveProvider client={…}>`; `window.__dropLive` in mock builds only.
- `app/providers.tsx`: `<AppLiveProvider>` inside `QueryClientProvider`/`I18nProvider`, around `SessionGate`.
- Nothing follows a drop until F06, so the provider opens nothing (live e2e unchanged).

**Build checks** (`scripts/api-mode.mjs`):

- `LIVE_DEV_MARKERS`: `contracts/ws-events.schema.json` (the schema's `$id`), `strictRequired` (an ajv option name,
  which survives minification), `live.fake.test`, `127.0.0.1:4175`, `mock-ticket`. `__dropLive` joins
  `MOCK_MARKERS`.
- `check --expect live` fails on any of them in `out/`.
- `check --expect mock` fails when a route's first-load asset carries the validator, or when no file carries it (the
  markers no longer match).
- `assetsOf` moves from `.size-limit.js` to `scripts/first-load.mjs`, shared by both.

**Lint** (packages/config/eslint.mjs): the mini-app may not import `@drop/live/testing` (tests may). A static
`@drop/live/validate` import is banned outside tests, and `import()` of it is allowed in `src/lib/live.tsx` only.

**Scripts and runners**: root `fake-live` script (`jiti e2e/fake-live-server.ts`). Root `dev` becomes
`turbo run dev fake-live` with turbo.json `//#fake-live` (persistent, no cache). Playwright gets a `webServer` entry
for it (url `/health`, reused when running). The root Vitest also includes `e2e/**/*.test.ts` (AC 1).

**Query keys:** `dropMe(id)`, `wallet` (invalidated). **Error codes:** ticket failures → backoff (F05a), with
`Retry-After` honoured and 401/403 reported (D4). **i18n:** none. **ETB:** none.

## Screens and states

None: `touches_ui: false`, and nothing is rendered. The browser runs in AC 2 are behaviour tests, not screenshots.

## Files

| File | Why |
| --- | --- |
| `docs/tasks/F05b/{plan,report,spec}.md`, `docs/tasks/README.md`, `docs/tasks/F05/spec.md` | plan, status (F05 done with F05b) |
| `e2e/fake-live-server.ts` | the real fake server: `ws` + one F05a `FakeLive` per scope, control API |
| `e2e/fake-live-server.test.ts` | AC 1: the F05a client in Node on the real server; handshake refusal; scopes; violations; JSON-only control |
| `e2e/live.ts`, `e2e/live-socket.spec.ts` | AC 2: helpers and the browser runs on the mock build |
| `playwright.config.ts` | `webServer` for the fake server; `live-socket` in the static project |
| `package.json`, `pnpm-lock.yaml`, `turbo.json`, `vitest.config.ts` | `ws`, `@types/ws`, `jiti` (dev); `fake-live` script and root task; `dev` starts it; e2e unit tests |
| `packages/live/src/client.ts` (+ `client.test.ts`, `react.test.tsx`) | `onEnd`, `onTicketError`, `you` in `onSnapshot`, `Retry-After`, hidden close |
| `packages/live/README.md` | the wiring and the new callbacks (`index.ts` needed no change: `DropEnd` was already exported) |
| `packages/api/src/problem.ts` (+ test) | `retryAfterS` on a 503 |
| `packages/api/src/queries.ts` (+ test) | `queryKeys.dropMe`, `dropMeQuery` |
| `packages/api/src/mocks/index.ts`, `browser.ts`, `browser-support.ts` (+ test), `README.md` | `LOCAL_LIVE_URL`, ticket URL and scope in the browser |
| `apps/miniapp/src/lib/live.tsx` (+ `live.test.tsx`), `README.md` | the app's live store and provider |
| `apps/miniapp/src/lib/api.ts`, `mocks.ts` | `exposeLive`: `window.__dropLive` set from the mock-only module (added in step 4: only `api.ts` may load `./mocks`, so the handle lives there, not in `live.tsx`) |
| `apps/miniapp/package.json`, `next.config.ts` | `@drop/live` dependency, transpiled |
| `packages/api/src/mocks/live-url.ts`, `node.ts` | (added in step 3) the live URL constants in a module the server can import without MSW; `MockApi.fetch` on the Node mock too |
| `apps/miniapp/app/providers.tsx` | mounts it |
| `scripts/api-mode.mjs` (+ `api-mode.test.mjs`), `scripts/first-load.mjs`, `.size-limit.js` | AC 3's build checks; shared first-load list |
| `packages/config/eslint.mjs` (+ `eslint.test.ts`) | the two import rules |
| `.claude/skills/frontend-patterns/SKILL.md` | "Tests › Live": the real server and its control API (asks first) |

## Acceptance criteria → tests

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 gap | `e2e/fake-live-server.test.ts` › "the F05a client on the real server: the gap script sends one resubscribe and ends on the fresh snapshot plus bid 3417" | Real server on port 0, MSW node tickets → it, Node's `WebSocket`, validator on. `/state` shows 2 `sub`s; the view has seq 3417, `bidCount` 3417, Meron_19 leading, `recentBids` 3417, 3416, … with no repeat; `you` is 3417's |
| 1 disconnect | same file › "the disconnect script goes stale within 3 s and live again on a fresh snapshot, with a new ticket" | real time: `stale` 3 s (−5/+150 ms: timers fire late under load) after the server's last frame, `live` before it; no `live` view on the old data between stale and the fresh snapshot (review L4); then `live` with seq 3420. Distinct tickets; the refused ones never opened |
| 1 (server) | same file › "a refused connection fails the handshake: it never opens", "scopes are isolated: a drop in one leaves another's socket open", "a client frame the contract rejects is recorded, not passed on, and the socket stays up", "the control API takes JSON only, and refuses what it can't do" | the bridge's own behaviour |
| 2 | `e2e/live-socket.spec.ts` › "the mock build's live client connects with a mock ticket, subscribes and goes live" | `window.__dropLive.follow(id)` → `POST /live/ticket` in the MSW log, a connection with `mock-ticket-1`, `sub`, `connection: "live"`, seq 3412 once the script's 6 messages have gone out (review Q2), one `sub`; no console error |
| 2 | same › "a dropped socket shows stale within 3 s, then live again on a fresh snapshot" | disconnect script: `stale` 3 s (−10/+150 ms) after the server's last frame (`lastSentAt`, the page's clock), the first new attempt within 1.5 s of the drop (a close, not a silent socket), `live` with seq 3420 later on a new ticket; `violations: []`; console errors only Chromium's own, one per refused handshake |
| 2 (D1) | same › "the contract validator runs in the mock build: a message it rejects is dropped and logged" | `pushRaw` of a `bid` with an extra field → one `console.error` "[live] dropped a message the contract rejects"; the view is unchanged |
| 3 | `scripts/api-mode.test.mjs` › "--expect live fails on the live client's dev tools (F05b AC 3): %s" (each of `LIVE_DEV_MARKERS`); "--expect mock fails when a page's first load carries the validator: it must be a lazy chunk (F05b)"; "--expect mock fails when no file carries the validator…"; "finish-build: a build with the live dev tools fails unless the shell asked for mock (F05b)"; "finds the marker %s…" (`__dropLive`) | the checks on fixture `out/` trees |
| 3 | `pnpm build` → "api mode (live) OK"; `pnpm build:mock` → "api mode (mock) OK"; `pnpm size` figures (report) | the real builds |
| 3 | `packages/config/eslint.test.ts` › "the mini-app never imports %s statically outside its tests"; "only src/lib/live.tsx may load @drop/live/validate with import(), and nothing loads the testing helpers" | the source rule behind it |
| scope: wiring | `apps/miniapp/src/lib/live.test.tsx` › "a snapshot refetches at once, then at most once per 2.5 s per drop, the last one trailing"; "no refetch when a you came after the sub: the server already said"; "a cancelled or postponed drop refetches at once, whatever the throttle; a close doesn't"; "refetchUserState invalidates the drop's /me and the wallet — never patches them"; "rebuilt when the session leaves signed-in, anonymous or error — not on a refresh or the first sign-in" (SEC2); "a status that changed before start() is caught up"; "AppLiveProvider: useLiveDrop connects through the app's api; a rebuild closes that socket and resubscribes on a new one"; "a refused ticket is reported by its code and status only" | the F05a in-memory fake; tickets from the mock's own handler (`MockApi.fetch`) |
| SEC1/D2, D1 | `client.test.ts` (F05a, existing) › loopback opt-in; `live.test.tsx` › "loopback ws: (the local fake live server) opens only with the dev tools", "with the dev tools, a message the contract rejects is dropped and logged once the validator loaded" | |
| C3/D4 | `client.test.ts` › "a busy 503's Retry-After is the shortest wait before the next ticket (the backoff still applies when longer)"; "onTicketError gets each refused ticket's problem, never a network failure"; `react.test.tsx` › "C3: a busy 503's Retry-After holds even when the device comes back online meanwhile", "L3: a Retry-After still holds after the last follower left and a new one came"; `problem.test.ts` › "a busy 503 INTERNAL carries Retry-After as retryAfterS…; nothing else does" | |
| 0.5.0 | `client.test.ts` › "onEnd fires once for a cancelled or postponed drop, not again on a repeat"; "onSnapshot gets the you held after the snapshot" | |
| P1b/D5 | `react.test.tsx` › "D5/P1b: a page hidden for 30 s closes its socket; visible again, a new ticket, socket and sub"; "D5: back to the front within 30 s keeps the socket, and each time it hides counts from then"; "D5 (review P2): a drop followed while the page is already hidden closes its socket 30 s later"; "L1: while hidden, nothing reconnects — not `online`, not a backoff timer armed before the hide" | jsdom `visibilityState`, fake timers |
| scope: mocks | `browser-support.test.ts` › "at the local fake live server, in the scope a Playwright test picked", "refuses a scope that isn't 1–64 letters, digits, - or _…", "a mock answers a request without intercepting the network (fetch)…"; `queries.test.ts` › "dropMeQuery reads GET /drops/{dropId}/me under the drop's prefix, so a join of the drop refreshes it too" | |
| review | `e2e/fake-live-server.test.ts` › "only this machine's pages and tools may use it: another Origin or Host is refused (review SEC1)", "a hung handshake the client gives up on, half-closes or resets is closed, never fatal; close() still resolves (review Q1)", "a frame over 64 KiB closes the socket (review SEC3)"; `live.test.tsx` › "a postponed drop refetches at once too (review Q4)", "a cancelled drop known only from a snapshot (its event lost to a resync) refetches at once, you or not (review S1)", "the validator starts loading when the store starts (an effect), once, not while the first render runs (review P1)" | |

## Risks

- **Live/clock:** the protocol rules don't change. The new client code (hidden close, Retry-After, callbacks) gets
  fake-timer tests, and every F05a test still passes. Real-time Node and browser runs use generous timeouts but
  assert the spec's 3 s exactly as a bound. `live-clock-reviewer`.
- **Server is right / money:** the refetch only invalidates. Nothing is patched or derived. Ends refetch at once.
- **Security:**
  - The new packages are dev only.
  - The fake server listens on 127.0.0.1 only, its control API is JSON-only, and it never logs tickets.
  - Loopback `ws:` and `__dropLive` exist only in dev and mock builds, and the live build is checked for the URL,
    ajv, the schema, `mock-ticket` and `__dropLive`.
  - The identity rebuild (SEC2) is covered by a test.
  - `security-reviewer`.
- **Bundle:** `@drop/live`'s main entry adds about 4–4.5 kB gz to every route's first load (F05 perf note: about
  237–238 kB of 300). The validator is a lazy chunk in dev and mock builds and is absent from the live build. Size
  figures go in the report. `perf-budget`.
- **Flakiness:** real sockets and real time. Each test has its own scope, and the drop-to-stale bound is measured
  from the server's drop (`/state` gives the time).
- **Accessibility / privacy:** nothing rendered. `phoneMask` passes through untouched.

## Out of scope

- The live room and waiting room (F06, F07), and a default story for `pnpm dev` drops with no script (F06 picks one
  that matches the Galaxy fixture).
- Render batching (D6 → F06), timer consolidation (D7 → F12), the suspended-account screen (D4 → product).
- Reconciling events during a resync (F05 L5) and flushing samples on a clock jump (L10), which stay follow-ups.
- Contract requests 005/006 (unchanged, still open).

## Steps

1. `packages/api`: `retryAfterS`, `dropMe`, `LOCAL_LIVE_URL`, worker `liveUrl` + scope (tests first).
2. `packages/live`: callbacks, Retry-After, hidden close (tests first).
3. `e2e/fake-live-server.ts` + its Node tests (AC 1); deps, scripts, turbo, Vitest include.
4. Mini-app: `src/lib/live.tsx`, `AppLiveProvider`, providers, lint rules (tests first).
5. Build checks: markers, first-load check, shared `assetsOf` (AC 3).
6. Playwright: `webServer`, `e2e/live.ts`, `live-socket.spec.ts` (AC 2).
7. Docs: READMEs, frontend-patterns.
