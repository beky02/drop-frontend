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

`pnpm verify` (22 Nov 2026): **PASS**, exit 0, no test passed only on retry. **Final run after the review fixes:
PASS**, exit 0, no retries. Unit tests 1,510: api 422, ui 427, miniapp 207, core-ts 140, live 122, root 113, config
47, i18n 17, telebirr 15. E2E: live 14, static 165, dev 2, stories 220. Size: `/drop` **258.61 kB**, `/` 254.52 kB,
`/welcome` 245.62 kB, others 241.60–241.77 kB, about +0.1 kB over the first run. The figures below are from the
first run.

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

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1. F05a client in Node on the real fake server: `gap` sends one resubscribe and ends in the right state; `disconnect` goes `stale` within 3 s and `live` again on a fresh snapshot | **MET** | `e2e/fake-live-server.test.ts` › "the gap script sends one resubscribe and ends on the fresh snapshot plus bid 3417" — PASS: 2 subs; seq/bidCount 3417; Meron_19 leading; rows 3417…3412 with no repeat once the script's 12 messages are out; `you` `[null, 3412, null, 3416, 3417]`. › "the disconnect script goes stale within 3 s…" — PASS: stale 3 s (−5/+150 ms) after the server's last frame, which came 400 ms before the drop; no `live` on old data before the fresh snapshot; then `live` on 3420 with new tickets, the refused attempts never opened. Validator on both sides, no console error |
| 2. Mock build in a browser: the mini-app's live client connects with a mock ticket, subscribes, goes `live`; a dropped socket shows `stale`, then `live` again | **MET** | `e2e/live-socket.spec.ts` (static project, Chromium, 360 × 800): "the mock build's live client connects…" — PASS (MSW `POST /live/ticket` authenticated, `mock-ticket-1`, one `sub`, `live` at 3412 after the script's 6 messages, offset a whole number of ms); "a dropped socket shows stale within 3 s, then live again on a fresh snapshot" — PASS (−10/+150 ms from `lastSentAt`; first new attempt < 1.5 s after the drop; `live` on 3420; only Chromium's own handshake errors, one per refused connection); "the contract validator runs in the mock build…" — PASS |
| 3. The live build has no fake server URL, no ajv, no validator; size-limit within budget (figure recorded) | **MET** | `pnpm build` → "api mode (live) OK: no MSW code, no worker file and no live dev tools in out/." (markers: schema `$id`, `strictRequired`, `live.fake.test`, `127.0.0.1:4175`, `mock-ticket`, `__dropLive`), and a grep of `out/` finds none; `pnpm build:mock` → "…the contract validator is a lazy chunk"; `scripts/api-mode.test.mjs` (each marker, first-load, missing chunk, finish-build) PASS; `pnpm size`: `/drop` 258.51 kB of 300 (Automated gate) |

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
| `react.test.tsx` › "D5 (review P2): a drop followed while the page is already hidden closes its socket 30 s later" | the hidden timer not armed on subscribe |
| `live.test.tsx` › "the validator starts loading when the store starts (an effect), once…" (review P1) | loaded on every `start()` (StrictMode: twice) |
| `live.test.tsx` › "a cancelled drop known only from a snapshot… refetches at once, you or not" (review S1) | the snapshot-status branch removed |
| `live.test.tsx` › "a postponed drop refetches at once too" (review Q4) | `onEnd` refetching for `cancelled` only |
| `problem.test.ts` › "a busy 503 INTERNAL carries Retry-After as retryAfterS…; nothing else does" (review C1) | `Retry-After` read on any 503 |
| `browser-support.test.ts` › "a mock answers a request without intercepting the network…" (review C4) | the unhandled request not logged |
| `fake-live-server.test.ts` › "…a hung handshake the client gives up on, half-closes or resets is closed, never fatal; close() still resolves" (review Q1) | (a) no `error` listener on the raw socket: an unhandled `ECONNRESET` fails the run; (b) no `end` handler: the half-closed one stays `connecting`; (c) pending sockets not cut on `close()`: it never resolves |
| `fake-live-server.test.ts` › "only this machine's pages and tools may use it…" (review SEC1) | the Origin check removed; separately, the HTTP Host check removed |
| `fake-live-server.test.ts` › "a frame over 64 KiB closes the socket" (review SEC3) | no `maxPayload` |
| `fake-live-server.test.ts` › the gap test's wait for the script's 12th message (review Q3) | a repeated bid applied as a new row: `3417` twice (caught only once the test waits for the last frame) |
| `fake-live-server.test.ts` › the disconnect test's "never live on old data" (review L4) | any frame wakes a drop. The first version filtered by time and stayed green: the pong and the snapshot land in the same millisecond. Rewritten to filter by order; it then failed |
| `live-socket.spec.ts` › "the mock build's live client connects…" with the wait for the script's 6 messages (review Q2) | an older bid treated as a gap (rebuilt mock bundle): it ends on 3410 instead of 3412 |
| `react.test.tsx` › "L1: while hidden, nothing reconnects — not `online`, not a backoff timer armed before the hide" (review L1) | (a) `retryNow` without the hidden check; (b) the backoff timer without it |
| `react.test.tsx` › "L3: a Retry-After still holds after the last follower left and a new one came" (review L3) | `notBefore` reset on shutdown; separately, a new follower's first attempt ignoring it |

Not proven by a behaviour test: Q6 (a typed `"retryAfterS" in problem` instead of a cast: compile-time only, covered by the Retry-After tests), Q7 (`whenConnection`'s deadline: a test-helper failure message), the `.catch` on `exposeLive`'s mock import (mock builds only), and the CLI waiting for a taken port. The last one was checked by hand: two servers; the second logs that it waits, takes over when the first stops, and stops cleanly.

## Screens

None: `touches_ui: false`. F05b renders nothing, and the browser runs above are behaviour tests.

## Review findings

Panel, 22 Nov 2026:
- PASS: spec-verifier, contract-keeper, security-reviewer, perf-budget.
- FAIL: quality-reviewer (Q1, MAJOR) and live-clock-reviewer (L1, MAJOR). Both were fixed with a test that fails without the fix; MAJORs need no re-review.

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| Q1 | quality (live-clock L8) | MAJOR | Fake server: a hung handshake the client gave up on, half-closed or reset stayed `connecting`; a reset crashed the server (`ECONNRESET`); `close()` never resolved; `reset` left pending handshakes | Fixed in `c09fe88`: `error`/`end`/`close` handlers on the raw socket, pending sockets per scope cut on `reset`/`close()`, `ws` errors swallowed. Test "…hung handshake… (review Q1)" |
| L1 | live-clock | MAJOR | `online` (and a backoff or Retry-After timer armed before a hide) reconnected while hidden, after the 30 s close, with no hidden timer | Fixed in `c09fe88`: `retryNow` and every reconnect timer skip while hidden; a socket that opens while hidden arms the 30 s close (backstop). Test "L1: while hidden, nothing reconnects…" |
| S1 / L2 | spec, live-clock | MINOR | A cancelled/postponed drop known only from a snapshot (its event lost to a resync) refetched throttled, or not at all after a `you` | Fixed in `c09fe88`: a CANCELLED/POSTPONED snapshot refetches at once, once per drop. Test "…known only from a snapshot…" |
| S2 | spec | MINOR | plan.md out of step with the code (bounds, AC 2 seq, test titles, design names, `index.ts`) | Fixed in the finish commit |
| S3 | spec | MINOR | F06's spec still said F05b may batch | Fixed: F06's note says D6 leaves batching to F06; F06 also gets the `dropMeQuery` hand-off note |
| S4 / C2 | spec, contract | NOTE / MINOR | Report lacked AC status, contract requests, follow-ups | Fixed (sections below) |
| C1 | contract | MINOR | `retryAfterS` on any 503 (a gateway's too), against the contract's split between the busy answer and a gateway error | Fixed in `c09fe88`: only on a problem+json 503 `INTERNAL`. Test "…nothing else does" |
| C3 | contract | MINOR | A 403 ticket retried every ~8 s for as long as the drop is followed | Follow-up: D4 (approved) keeps the backoff; contract 0.6.0 (drop-backend B08, unmerged) declares 401/403 and close codes 4401/4409, so the `contracts: sync 0.6.0` PR settles it |
| C4 | contract (quality) | MINOR | `MockApi.fetch` answered unhandled requests quietly | Fixed in `c09fe88`: logged with `console.error` (the Node tests fail on any). Test updated |
| SEC1 | security | MINOR | Fake server had no Host/Origin check (cross-site WebSocket, DNS rebinding) | Fixed in `c09fe88`: Host must be this machine on its port; Origin absent or a page on this machine. Test "…another Origin or Host is refused" |
| SEC2 | security | MINOR | The rebuild keys on session status, correct only while every change of user first leaves a settled status | Follow-up (session lane, F02's area): an identity generation on the session. True today: every `adopt()` of a new user follows `signing-in`, as the SEC2 test exercises. Done in F02d |
| SEC3 | security | NOTE | 100 MiB frames, unbounded scope state | Fixed in part: `maxPayload` 64 KiB (test). Scope and `received` caps: follow-up (local tooling, low risk) |
| SEC4 | security (contract C7, live-clock note) | NOTE | Query cache survives an identity change (`me`, `wallet`, `dropMe`) — pre-existing | Follow-up (session lane): remove user-scoped queries on the same identity signal. Done in F02d |
| SEC5 | security | NOTE | Chromium prints a failed handshake's URL with `?ticket=` | No change: browser and contract design, single-use 60 s ticket; our code never logs it |
| P1 | perf (quality Q8) | MINOR | Validator loaded during the first render (twice in StrictMode) | Fixed in `613460f`: loaded once, from `start()`. Test "the validator starts loading when the store starts…" |
| P2 | perf (quality, live-clock notes) | MINOR | A drop followed while already hidden never got the 30 s close | Fixed in `613460f`. Test "D5 (review P2)…" |
| P3 | perf | MINOR | The live client (~5.5 kB gz) is in routes that never follow a drop | Follow-up (F12, or sooner if headroom gets tight): lazy-load the client on the first subscribe |
| Q2 / Q3 | quality | MINOR | Tests asserted before the script's last frames | Fixed in `c09fe88`: `messagesSent` per connection in `/state`; both tests wait for the script's count |
| Q4 | quality | MINOR | The app's postponed branch had no test | Fixed in `c09fe88`. Test "a postponed drop refetches at once too" |
| Q5 / L6 | quality, live-clock | MINOR / NOTE | Throttle and `notBefore` on the wall clock | Follow-up with F05's L10 (clock jumps): one change to `performance.now()` across the client, its tests and the store |
| Q6 | quality | MINOR | `retryAfterS` read through a cast | Fixed in `c09fe88`: `"retryAfterS" in problem` |
| Q7 | quality | MINOR | `whenConnection` could loop until the test timeout | Fixed in `c09fe88`: 10 s deadline with the last connection in the error |
| L3 | live-clock | MINOR | Retry-After forgotten on shutdown or rebuild; no upper bound | Fixed in `c09fe88` for shutdown (test "L3…"). A rebuilt client starts without it, and capping a long `Retry-After` is a product/contract question: follow-up |
| L4 | live-clock | MINOR | Nothing asserted no `live` view on old data before the fresh snapshot | Fixed in `c09fe88` (Node test; proven) |

Notes (no decision needed), one line each:
- L5: a return to visible after frozen timers can show `live` for one timer turn (pre-existing, F05 L10).
- L7: teardown doesn't abort an in-flight ticket request (≤ 10 s, one ticket wasted).
- C5: `play` scripts are typed F05a samples, not checked at runtime; the server doesn't enforce single-use tickets.
- C6: drop-backend's working copy is on `task/B08` (0.6.0, unmerged); main is 0.5.0, the same as ours. The 0.6.0 sync will touch tickets, close codes, coalesced bids and `you` after every snapshot.
- C7: `dropMeQuery` has no `enabled` guard: F06 enables it only when signed in (added to F06's spec).
- P4–P6: refetch timers are not cleared on release (at most one invalidation); F06 has about 58 kB of headroom on `/drop/live`; a runtime "no validator request before follow()" check would also catch a deliberate early load.
- S5: no test drives the socket in `pnpm dev`; the dev path is the mock build's (same constants, same worker default). See Gaps.
- Q8: StrictMode's discarded store is inert (and, after P1, loads nothing).

## Gaps

- **No frames exported.** Not needed: F05b has no UI.
- **`pnpm dev` isn't driven by a test.** The dev project's two existing tests ran, and Playwright started the fake
  server next to the reused dev server. The dev path uses the same constants and worker default as the mock build that
  AC 2 drives. Risk: low.
- **`e2e/` has no typecheck.** The new files were checked once with a temporary strict tsconfig (clean), but a later
  edit could drift. Follow-up.
- **The real-time tests depend on machine load.** Stale bounds allow +150 ms, after timers fired 90 ms late in
  `pnpm check`; a 3.4 s stale still fails. No test passed only on retry.
- **A real gateway isn't simulated.** Coalesced bids, `fromSeq` and close codes come with contract 0.6.0, unmerged in
  drop-backend.
- **Chromium only.** The telebirr WebView may differ in background-timer throttling. The hidden close relies on
  `visibilitychange` and timers.

## What changed

- **A real fake live server** (`e2e/fake-live-server.ts`):
  - It runs on 127.0.0.1:4175, with one F05a fake per scope behind real sockets.
  - It has a JSON-only control API, checks every client frame against the contract, and only answers this machine.
  - `pnpm dev` and Playwright start it, and `e2e/live.ts` drives it.
- **The mini-app's live wiring** (`src/lib/live.tsx`, in `providers.tsx`):
  - Tickets go through the app's API.
  - The user's state and wallet are refetched after snapshots, at most every 2.5 s per drop, and at once when a drop
    is cancelled or postponed.
  - A new client is built when the session changes hands.
  - The validator and loopback `ws:` exist in dev and mock builds only. Mock builds also get `window.__dropLive` for
    Playwright.
- **The live client** (`packages/live`):
  - `onEnd`, `onTicketError`, and the `you` passed to `onSnapshot`.
  - `Retry-After` from the contract's busy 503 sets the shortest next wait, even across leaving and coming back.
  - A hidden page closes its socket after 30 s, and nothing reconnects while hidden.
- **`packages/api`:** `retryAfterS` on the busy 503, `queryKeys.dropMe` + `dropMeQuery`, mock tickets pointing at the
  local server in a test's scope, and `MockApi.fetch`.
- **The build checks** (AC 3): a live build fails on the validator, the schema, a fake server's URL, mock tickets or
  `__dropLive`. A mock build fails if a first load carries the validator. Lint keeps the live dev tools out of shipping
  code.

## Deviations from the design

- **UI:** none (no UI).
- **From the spec:**
  - The validator runs in mock builds too, not only in development. This is D1, from the spec's own Notes ("development
    / mock"), approved at the plan gate.
  - Render batching (P2) is left to F06 (D6), and timer consolidation (P3) to F12 (D7), both approved.
- **From TDD §6:** pings every 2 s, `?ticket=`, and `you` as its own event (unchanged from F05a).

## Contract requests

None new. These existing ones are still open, and this task follows their "until it lands" rules:

- [001 — auth and consent errors](../../contract-requests/001-auth-and-consent-errors.md): whether `POST /live/ticket`
  with an expired token answers 401 or an anonymous 200 (D4). Answered by drop-backend 0.6.0 (B08, unmerged).
- [005 — live protocol gaps](../../contract-requests/005-live-protocol-gaps.md): no `you` after a snapshot (hence the
  refetch stopgap), the heartbeat (hence 2 s pings), `pausedAt`, `fromSeq`. 0.6.0 answers `you` after every snapshot.
- [006 — tidy](../../contract-requests/006-tidy-problem-and-ws-base.md): `base.type` (the validator keeps
  `strictRequired: false`).

## Follow-ups

- **`contracts: sync 0.6.0`** (when drop-backend B08 merges):
  - Ticket errors (401/403/429/503 declared, close codes 4401 and 4409). This also settles C3: stop asking after a 403.
  - The ticket `url` now includes the ticket: the mock should return it.
  - `you` after every snapshot: drop the 005 refetch stopgap.
  - Coalesced bids, the `error` message, and snapshots the client didn't ask for.
  - On cancelled/postponed, a random 0–2 s delay before the refetch.
- **Session lane (F02's area), SEC2 and SEC4:** an identity generation on the session for the live rebuild, and
  removal of the user-scoped queries (`me`, `wallet`, `dropMe`) on the same signal.
- **F06:**
  - Measure render cost on a low-end phone and batch per animation frame if needed (D6, in F06's spec).
  - Read `you` or `dropMeQuery` (enabled only when signed in).
  - Navigate on `status`, not `end`.
- **F12:**
  - Consolidate the client's timers (D7, P3).
  - Lazy-load the live client on routes that never follow a drop (perf P3).
  - Move timers to `performance.now()` and handle clock jumps (Q5, L6, F05 L10).
  - Abort an in-flight ticket on teardown (L7).
  - Cap the fake server's scopes and frame logs (SEC3).
  - Add a typecheck for `e2e/`.
- **Product:** a screen for a suspended account (`FORBIDDEN`, D4), and whether a very long `Retry-After` should be
  capped (L3).
- **The parent task:** F05 is done with F05b (status set in this commit).
