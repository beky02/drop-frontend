# F05b — report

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
