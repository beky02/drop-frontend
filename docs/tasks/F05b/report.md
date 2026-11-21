# F05b — report

## Review brief

- **Fake live server:** `e2e/fake-live-server.ts` runs `ws` on 127.0.0.1:4175 and bridges each socket to its scope's
  F05a `createFakeLive`, with a JSON control API. Tests: `e2e/fake-live-server.test.ts` (AC 1, Node). Helpers:
  `e2e/live.ts`. Wiring: `playwright.config.ts` webServer, root `fake-live`/`dev` scripts, the `//#fake-live` turbo
  task, root Vitest includes `e2e/*.test.ts`. New dev dependencies `ws`, `jiti` (both already in the lockfile) and
  `@types/ws`.
- **`packages/live` `client.ts`:**
  - `onSnapshot(…, you)`; `onEnd` once per end; `onTicketError`.
  - `Retry-After` as the shortest next wait (`notBefore`, also on online/visible); a page hidden for 30 s closes its
    socket.
- **`packages/api`:** `retryAfterS` on a busy 503 (`problem.ts`); `queryKeys.dropMe` + `dropMeQuery`;
  `LOCAL_LIVE_URL` (`mocks/live-url.ts`); the browser worker's ticket URL + `drop.mocks.live` scope; `MockApi.fetch`.
- **Mini-app:** `src/lib/live.tsx` (store, the session-rebuild rule, refetch throttle, dev tools); `api.ts`
  `exposeLive` → `mocks.ts` `window.__dropLive`; `app/providers.tsx`; lint rules in `packages/config/eslint.mjs`.
- **AC 3 checks:** `scripts/api-mode.mjs` (`LIVE_DEV_MARKERS`, the mock first-load check, `finishBuild`), with
  `scripts/first-load.mjs` shared with `.size-limit.js`. AC 2: `e2e/live-socket.spec.ts` (Chromium, mock build).
- **Risk:**
  - The rebuild rule (D3) and the throttle (D8).
  - The dev tools folding out of a live build, which is checked on the output.
  - Hidden close and `Retry-After` timers.
  - Real-time tests.
  - About +6 kB gz on every route.
- **User's decisions:** Phase 0, build on the current contract (0.5.0 then landed on main first); plan gate, D1–D8
  approved as written.
- **Not done:** render batching (D6 → F06), timer consolidation (D7 → F12), a suspended-account screen (D4 →
  product), a default story for `pnpm dev` drops (F06), a typecheck for `e2e/` (it has none today).

## Automated gate

`pnpm verify` (22 Nov 2026): **PASS**, exit 0, no test passed only on retry.

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries + the new live dev-tools rules), unit tests, golden, i18n, generated types, Prettier, static export (source) | PASS. Unit tests 1,501: api 422, ui 427, miniapp 204, core-ts 140 (golden CSVs), live 119, root 110 (scripts + `e2e/fake-live-server.test.ts`), config 47, i18n 17, telebirr 15. One existing lint warning (`home.test.tsx` `_prefetch`, not this branch) | `pnpm check` |
| live build + static export (out) + api mode (live): no MSW, no worker, **no live dev tools** (AC 3) | PASS — `api mode (live) OK: no MSW code, no worker file and no live dev tools in out/.` | `pnpm build` |
| size budget | PASS (see below) | `pnpm size` |
| live build in Chromium | PASS, 14 | `playwright test --project=live` |
| mock build + api mode (mock): the validator a lazy chunk (AC 3) | PASS — `api mode (mock) OK: out/ has the MSW worker and the mocks; the contract validator is a lazy chunk.` | `pnpm build:mock` |
| static e2e + axe, `live-socket.spec.ts` included (AC 2) | PASS, 165 | `playwright test --project=static` |
| `pnpm dev` | PASS, 2 (it reused the dev server already running on :3000/:3001; Playwright started the fake live server) | `E2E_DEV=1 playwright test --project=dev` |
| Storybook stories (axe, 48 px, Amharic) | PASS, 220 | `E2E_STORIES=1 playwright test --project=stories` |

**Size (live build, gzipped first load; budget 300 kB):**

- `/drop` **258.51 kB**, `/` **254.42 kB**, `/welcome` **245.52 kB**, other routes **241.50–241.68 kB**.
- That is about **+5.8–6.0 kB** on every route over F04b's 252.74 / 248.64 / 239.49 / 235.47–235.64 kB: `@drop/live`
  and the app's live store, now mounted.
- **Mock build:** first load `/drop` 259.13 kB, `/` 255.02 kB, `/welcome` 246.12 kB, about 0.6 kB over the live build
  for the lazy loader. The validator chunk (43.47 kB gz) is never loaded first.
- Headroom: 41.5 kB on `/drop`.

**Diff size:** about 1,030 lines of code, 1,110 of tests, 380 of docs. It stays one area (the live socket's transport
and its wiring), so no split.

## Self-review

- **Server is right:** the app never patches state. After a snapshot without a `you`, or a cancelled or postponed
  end, it invalidates `dropMe(id)` and `wallet` (`refetchUserState`, tested with `setQueryData` never called). The
  view comes from F05a's reducer only.
- **Money:** nothing new is computed or shown. `you`'s santim passes through untouched. No `/ 100`, `toFixed` or
  `parseFloat` in the diff.
- **Clock:** no new countdown. The new timers (hidden close, `Retry-After`, the refetch throttle) live in the client
  and the app's live store, never in a component. core-ts is untouched.
- **Idempotency:** none applies (`POST /live/ticket` takes no key; a new single-use ticket per attempt is asserted
  in Node and in the browser).
- **New values:**
  - `retryAfterS` is read only by `client.retry`, plus `rateLimitDelayMs`, which still acts on `RATE_LIMITED` only.
    The retry test title said "RATE_LIMITED only", so it was renamed.
  - `queryKeys.dropMe` is used by `dropMeQuery` and `refetchUserState`.
  - `LOCAL_LIVE_URL` is only the browser worker's default.
  - `onSnapshot`'s `you` is used only for the skip.
- **Async tests:**
  - Vitest tests run on fake timers past the arrival of what they assert.
  - Node and browser runs wait on the data itself (`until`, `expect.poll`, `whenConnection` in the page).
  - Real-time bounds are measured from the server's `lastSentAt`. 150 ms of slack after timers fired 90 ms late in
    `pnpm check`; a 3.4 s stale still fails.
- **Static export:** no Server Actions, cookies, middleware or dynamic segments; `check-static-export` passes on
  source and output. The prerender makes a store that never connects. Fixed in self-review: it no longer starts
  loading the validator in Node.
- **Boundaries and privacy:** `packages/practice` is untouched, and lint now bans `@drop/live/testing` and a static
  `@drop/live/validate` in the app. `phoneMask` is untouched. The ticket is never logged by our code. A refused ticket
  logs its code and status only.
- **Copy:** no UI strings; console lines are developer messages.
- **Screens:** none (`touches_ui: false`).
- **Docs:** plan Files and AC → test names were updated to match the code: `live.tsx`; `api.ts`/`mocks.ts` for
  `exposeLive`; `live-url.ts`; `MockApi.fetch`.

## Tests proven

Each new test failed once against the behaviour it guards, broken on purpose (then restored):

| Test | What was broken |
| --- | --- |
| `problem.test.ts` › "a busy 503 INTERNAL carries Retry-After as retryAfterS…" | `Retry-After` read on a 500 instead of a 503 |
| `queries.test.ts` › "dropMeQuery reads GET /drops/{dropId}/me under the drop's prefix…" | key `["drop-me", id]` (outside the drop's prefix) |
| `browser-support.test.ts` › "refuses a scope that isn't 1–64 letters, digits, - or _…" | the scope check skipped |
| `client.test.ts` › "onSnapshot gets the you held after the snapshot…" | `null` passed instead of the `you` held |
| `client.test.ts` › "onEnd fires once for a cancelled or postponed drop, and not again on a repeat" | fired on every applied end (the repeat too) |
| `client.test.ts` › "onTicketError gets each refused ticket's problem, never a network failure" | called for `NETWORK` too |
| `client.test.ts` › "a busy 503's Retry-After is the shortest wait before the next ticket…" | the next delay is the backoff step only |
| `react.test.tsx` › "C3: a busy 503's Retry-After holds even when the device comes back online meanwhile" | `retryNow` ignores the server's wait |
| `react.test.tsx` › "D5/P1b: a page hidden for 30 s closes its socket…" | no hidden timer armed |
| `react.test.tsx` › "D5: back to the front within 30 s keeps the socket, and each time it hides counts from then" | the timer never cleared, on a hide or on a return (either clear alone is enough — the first version of this test passed with one removed, so it was rewritten to need a fresh 30 s per hide) |
| `browser-support.test.ts` › "a mock answers a request without intercepting the network (fetch)…" | `getResponse` given no handlers |
| `e2e/fake-live-server.test.ts` › "the gap script sends one resubscribe and ends on the fresh snapshot plus bid 3417" | the client treats a gap as applied (no resubscribe) |
| `e2e/fake-live-server.test.ts` › "the disconnect script goes stale within 3 s…" | stale at 3.4 s. The first version measured from the drop and stayed green: the script's last frame is 400 ms before it. Rewritten to measure from the server's last frame (`lastSentAt`), within [3000 − 5, 3000 + 30] ms |
| `e2e/fake-live-server.test.ts` › "a refused connection fails the handshake: it never opens" | a refused upgrade left unanswered |
| `e2e/fake-live-server.test.ts` › "scopes are isolated…" | every connection in the default scope |
| `e2e/fake-live-server.test.ts` › "a client frame the contract rejects is recorded…" | violations not recorded |
| `e2e/fake-live-server.test.ts` › "the control API takes JSON only…" | the Content-Type check skipped |
| `live.test.tsx` › "a snapshot refetches at once, then at most once per 2.5 s per drop, the last one trailing" | no trailing call |
| `live.test.tsx` › "no refetch when a you came after the sub…" | refetch on every snapshot |
| `live.test.tsx` › "a cancelled or postponed drop refetches at once…; a close doesn't" | the end throttled like a snapshot; and (separately) a close refetching too |
| `live.test.tsx` › "refetchUserState invalidates the drop's /me and the wallet — never patches them" | the wallet left out |
| `live.test.tsx` › "rebuilt when the session leaves signed-in, anonymous or error…" | `idle` and `signing-in` counted as settled |
| `live.test.tsx` › "a status that changed before start() is caught up" | no catch-up in `start()` |
| `live.test.tsx` › "AppLiveProvider: useLiveDrop connects through the app's api; a rebuild closes that socket and resubscribes…" | listeners not told of the rebuild |
| `live.test.tsx` › "a refused ticket is reported by its code and status only" | the whole problem logged |
| `live.test.tsx` › "loopback ws: … opens only with the dev tools" | `allowLoopbackWs: true` always |
| `live.test.tsx` › "with the dev tools, a message the contract rejects is dropped and logged…" | no validator passed |
| `eslint.test.ts` › "the mini-app never imports @drop/live/testing / validate statically outside its tests", "only src/lib/live.tsx may load @drop/live/validate with import()…" | failed before the rules existed (written first) |
| `api-mode.test.mjs` › "--expect live fails on the live client's dev tools (F05b AC 3): <marker>" ×5 | the live check ignores the dev-tools files |
| `api-mode.test.mjs` › "--expect mock fails when a page's first load carries the validator…" | no first-load asset matched |
| `api-mode.test.mjs` › "--expect mock fails when no file carries the validator…" | the check skipped |
| `api-mode.test.mjs` › "finish-build: a build with the live dev tools fails unless the shell asked for mock" | the throw removed |
| `live-socket.spec.ts` › "the mock build's live client connects with a mock ticket, subscribes and goes live" | the fake server forwards no frame to the browser |
| `live-socket.spec.ts` › "a dropped socket shows stale within 3 s, then live again…" | (a) the server's drop leaves the TCP socket open: the first version stayed green, because a silent socket goes stale at 3 s too. Added "the first attempt within 1.5 s of the drop", which then failed at 6189 ms. (b) Stale at 3.4 s in a rebuilt mock bundle: 3412 ms > 3080 |
| `live-socket.spec.ts` › "the contract validator runs in the mock build…" | `validate: undefined` in `live.tsx`, rebuilt mock bundle: no error logged |
