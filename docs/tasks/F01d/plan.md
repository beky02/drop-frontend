# F01d — plan

Branch `task/F01d-api-mode-mock-free`.

**Plan gate (20 Nov 2026): approved** as written; `.env.example` stays unchanged (decision 9).

## Understanding

F01c built the mocks for Node; F01d makes the mini-app itself run on them in the browser and proves a production
build ships none of them. `NEXT_PUBLIC_API_MODE` picks `mock` (MSW's service worker answers every API request from
F01c's handlers) or `live` (drop-backend); left unset it means `mock` under `next dev` and `live` under
`next build`, so nobody ships mocks by forgetting a variable. The app's one API client waits for the worker before
its first request, so no request escapes to the network while it starts. A check on the built output fails a
live build that contains MSW code or the worker file — and, run the other way on a mock build, proves the check
still recognises MSW. `pnpm verify` builds live (static guard, mock-free, size) and mock (e2e); `pnpm screens`
builds mock.

## Doc conflicts and decisions

**One conflict, settled at the gate** (decision 9: `.env.example` stays as is); the rest are decisions.

**Decisions**

1. **Where the mode is resolved**: `scripts/api-mode.mjs` exports `resolveApiMode(value, { dev })` — `mock` or
   `live` as given, unset → `mock` when `dev`, else `live`, anything else throws (the build fails, naming the
   allowed values). `apps/miniapp/next.config.ts` becomes a phase function: it resolves the mode for
   `PHASE_DEVELOPMENT_SERVER` (dev) or any other phase (live) and inlines it with `env: { NEXT_PUBLIC_API_MODE }`,
   so the code always sees `"mock"` or `"live"` — also under a bare `next dev`/`next build`. The static-export guard
   already evaluates a function config (phase `phase-production-build`).
2. **Dead-code elimination is enough** (spiked on this branch, then reverted): with
   `if (process.env.NEXT_PUBLIC_API_MODE === "mock") await import("./mocks")`, Turbopack (Next 16.4.6's default)
   left no trace of the imported module in a live `out/` and put it in its own lazy chunk in a mock build. No
   `resolveAlias` stub is needed; the mock-free check stays the gate.
3. **The worker file** (`mockServiceWorker.js`, copied from the installed `msw` so its integrity checksum always
   matches): the mini-app's `dev` script runs `node ../../scripts/api-mode.mjs dev .` first, which copies it into
   `public/` in mock mode and removes it in live mode (git-ignored). The `build` script runs
   `node ../../scripts/api-mode.mjs finish-build .` after `next build`: it makes `out/` match **the code that was
   built** — MSW code present → the worker is copied in; absent → any worker (e.g. one a dev session left in
   `public/`, which `next build` copies into `out/`) is removed. Detecting from the output rather than re-reading the
   variable means an `apps/miniapp/.env.local` Next loaded can't desynchronise them.
4. **The mock-free check**: `scripts/api-mode.mjs check <app> --expect live|mock` scans every file in `out/`. Mock
   code = a `mockServiceWorker.js` file anywhere, or a file containing an MSW marker that survives minification
   (`mockServiceWorker`, `MOCKING_ENABLED`, `INTEGRITY_CHECK_REQUEST`) or ours (`__dropMocks`). `--expect live`
   fails on any; `--expect mock` fails unless both the worker and MSW code are there (so a marker that stops
   matching a future MSW is caught by the mock build, not silently passed). Exported functions are unit-tested on
   temp folders.
5. **Builds**: `node scripts/api-mode.mjs build live|mock` cleans `apps/miniapp/out`, runs Turbo's build with
   `NEXT_PUBLIC_API_MODE` set explicitly (live: every app; mock: the mini-app), then the static `--out` guard and the
   matching `check --expect`. Cleaning first matters: a Turbo cache hit restores outputs over whatever is there.
   Root scripts: `build:live`, `build:mock`; `verify` = check → `build:live` → `size` → `build:mock` → Playwright
   static (smoke, axe, new mocks spec) → dev; `screens` = `build:mock` → Playwright screens. Turbo already hashes
   `NEXT_PUBLIC_*`, so the two builds cache separately.
6. **The client waits**: `createApiClient({ …, ready })` gains an optional `ready: () => Promise<void>`, awaited
   before every request (before the token is read). If it rejects, the request isn't sent and fails as `UNKNOWN`
   with its cause (F01b Q1: only fetch failing is `NETWORK`).
7. **The app's client**: `apps/miniapp/src/lib/api.ts` — `API_MODE` (inlined), `api` (the one client: base
   `MOCK_BASE_URL` in mock mode, else `NEXT_PUBLIC_API_BASE_URL` defaulting to the contract's local server
   `http://localhost:8000/v1`, as `.env.example` has; F12 pins production), `getToken` returns null until F02, and
   `apiReady()`: in mock mode it `import()`s `./mocks` once and starts the worker (a failed start is retried on the
   next request); in live mode it resolves at once. `providers.tsx` calls `apiReady()` on mount so the worker is
   warm before F02's first request. `MOCK_BASE_URL` moves to `@drop/api`'s main entry (a plain string, tree-shaken
   from a live build); `@drop/api/mocks` keeps re-exporting it.
8. **`@drop/api/mocks/browser`**: `startMockWorker({ baseUrl })` → F01c's handlers + one for the product
   placeholder images (`https://cdn.drop.test/products/*.svg`, `placeholderImageSvg()`; F01c follow-up), MSW
   `setupWorker` with `quiet: true`. Unhandled requests: to the API's base → recorded in `unhandled` and errored
   (fails as `NETWORK`, never reaches a network); anything else (Next's chunks, fonts) bypasses. Scenarios named in
   `sessionStorage["drop.mocks"]` (a JSON array of names, or `[name, options]` pairs) are applied at start; an
   unknown name throws. Exposes `window.__dropMocks = { ready, use, reset, db, log, unhandled }` for Playwright —
   only reachable in a mock build (it lives in the lazily imported chunk; the check's `__dropMocks` marker proves
   it). State is in memory: it starts from the sample data on every page load.
9. **`.env.example` (conflict)**: it sets `NEXT_PUBLIC_API_MODE=mock`, while the spec says an unset mode means
   `live` for a build. It has no effect today: the README copies it to the repo-root `.env.local`, and Next only
   reads env files from `apps/miniapp/`. `.env*` files are protected, and every build script now passes the mode
   explicitly; the check fails a live build that has mocks anyway. **Recommended: leave `.env.example` as is**;
   F02/F12 (session, production config) decide where env files live.
10. **Lint** (F01c follow-up P2): in `apps/miniapp`, `msw`, `msw/*`, `@drop/api/mocks` and `@drop/api/mocks/*` may be
    imported only in `src/lib/mocks.ts`, and `src/lib/mocks.ts` itself may not be imported statically
    (`no-restricted-imports` checks declarations, not `import()`, so `api.ts`'s lazy import stays allowed). Added to
    the existing mini-app block so `next/headers`/`next/server` stay banned. Tests in `packages/config/eslint.test.ts`.
11. **What proves AC 1's "the client waits"**: no page makes a request yet (F02 adds the session). A unit test
    drives `api.ts` in mock mode (the first request starts the worker and is sent only after it is ready) and live
    mode (never imports the mocks); Playwright proves the worker answers the page and that overrides apply.

**Settled, not raised**: TDD §9 (Vite) vs ADR-F01; KICKOFF §3 puts MSW handlers in `e2e/` — F01b decided
`packages/api/src/mocks/`.

## Design

No screen, live field, ETB amount or i18n key changes.

```
NEXT_PUBLIC_API_MODE ──resolveApiMode (scripts/api-mode.mjs)──▶ next.config env ──inlined──▶ src/lib/api.ts API_MODE
                                     └─ dev script: public/mockServiceWorker.js; build: out/ matches the built code
api.ts  api = createApiClient({ baseUrl, getToken, ready: apiReady })      (mock: MOCK_BASE_URL)
        apiReady() ──mock only, once──▶ import("./mocks") ──▶ startMocks() ──▶ @drop/api/mocks/browser startMockWorker()
                                                                               └─ F01c handlers + images, sessionStorage scenarios,
                                                                                  window.__dropMocks
providers.tsx  useEffect(() => void apiReady())                              (warm-up; a no-op in live)
pnpm verify    check → build live → check --expect live → size → build mock → check --expect mock → e2e
```

## Screens and states

None: `touches_ui: false`, no frame, nothing visible changes. The smoke and axe runs now run on a mock build.

## Files

| File | Why |
| --- | --- |
| `scripts/api-mode.mjs` | resolve the mode; sync the worker for dev and after a build; the mock-free check; `build live|mock` |
| `scripts/api-mode.test.mjs` | the resolver, the detector, the sync and the check on temp folders |
| `apps/miniapp/next.config.ts` | phase function: resolve, validate and inline the mode |
| `apps/miniapp/package.json` | `dev`/`build` run the worker sync |
| `apps/miniapp/src/lib/api.ts`, `api.test.ts` | the app's client, `API_MODE`, `apiReady()`; tests in both modes |
| `apps/miniapp/src/lib/mocks.ts` | the only mini-app module that imports the mocks (lazily loaded) |
| `apps/miniapp/app/providers.tsx` | warm the worker on mount |
| `apps/miniapp/src/lib/README.md` | the API client and the mode |
| `packages/api/src/client.ts`, `client.test.ts` | the `ready` option |
| `packages/api/src/constants.ts`, `index.ts`, `mocks/index.ts` | `MOCK_BASE_URL` in the main entry, re-exported by the mocks |
| `packages/api/src/mocks/browser.ts`, `browser.test.ts` | `startMockWorker()`; unit tests of its pure parts (scenario list, request routing, images) |
| `packages/api/package.json`, `src/entry.test.ts` | the `./mocks/browser` export |
| `packages/api/README.md`, `.claude/skills/frontend-patterns/SKILL.md` | the browser entry, the mode, `window.__dropMocks` |
| `packages/config/eslint.mjs`, `eslint.test.ts` | decision 10 |
| `package.json` | `build:live`, `build:mock`; `verify` and `screens` use them |
| `playwright.config.ts` | the static project also runs `mocks.spec.ts` |
| `e2e/mocks.spec.ts` | AC 1 in the browser |
| `e2e/live.spec.ts` | (review round 1) the live build boots every route with no mocks, no worker, no console error |
| `.size-limit.js`, `turbo.json` | (review round 1) size refuses a mock `out/`; the build hash takes `.env*` and the build scripts |
| `e2e/dev.spec.ts` | `next dev` with the mode unset serves the worker and starts the mocks |
| `.gitignore` | `apps/miniapp/public/mockServiceWorker.js` |
| `README.md` | the API mode, the two builds |
| `docs/tasks/F01d/{spec,plan,report}.md`, `docs/tasks/README.md` | status |

**Changed while implementing** (each with its reason):

- `packages/api/src/mocks/browser-support.ts` (+ `browser-support.test.ts` instead of `browser.test.ts`): the browser
  entry's pure parts (the `sessionStorage` list, which requests are the API's, the image answers) live apart so
  Node tests can import them — `msw/browser` has no Node build.
- `apps/miniapp/next.config.ts` aliases `msw/browser` to its file **in mock mode only**: Turbopack couldn't resolve
  msw's `"./browser"` export (`"node": null` before `"default"`) in the browser or SSR graph. It doesn't apply to a
  live build, which never reaches the import. The dev phase is compared as the string
  `"phase-development-server"`: plain Node (the static-export guard) can't resolve `next/constants`.
- `scripts/api-mode.mjs` has no top-level await (Next `require()`s `next.config.ts`, which imports it) and imports
  `check-static-export.mjs` only inside `build` (the guard imports `next.config.ts`, which imports this file).
- `packages/config/eslint.mjs` ignores `**/mockServiceWorker.js`: the copy in `public/` is msw's file, not ours.
- `providers.tsx` logs a failed mock start (`console.error`): in mock mode it means no API answers at all.

**Review round 1 changes** (report.md, Review findings; each amends a decision above):

- Decision 3: `finish-build` **fails closed** — a build with mock code passes only when the shell set
  `NEXT_PUBLIC_API_MODE=mock` (it runs in its own process, so an `apps/miniapp/.env*` file Next loaded can't fake
  it); otherwise every worker is removed (SEC1, Q2).
- Decision 5: root `pnpm build` is the clean, checked live build (`node scripts/api-mode.mjs build live`; no
  separate `build:live`); Turbo's build hash takes `.env*` (`inputs`) and `scripts/api-mode.mjs`,
  `scripts/check-static-export.mjs` (`globalDependencies`); `pnpm size` refuses a mock `out/` (P3); `pnpm verify`
  runs a browser smoke on the live build (`e2e/live.spec.ts`, project `live`) before it builds mock (Q10).
- Decision 4: two more markers — `__dropMockApi__` (`MOCK_API_MARKER`, in every mock server, so handlers and
  fixtures are caught without browser code) and `api.drop.test` (the mock host, now folded out of a live build)
  (Q1, SEC3, P1).
- Decision 7: `api.ts` picks the base URL and `startMocks` at module level, so a live build folds the mock side away
  (P1, Q7); the providers' warm-up is behind the mode.
- Decision 8: an unmocked API request is refused by the worker (the callback throws → MSW answers 500 naming it;
  returning passed it through to the network) (C2, SEC2); the `sessionStorage` list is parsed and checked before
  any worker is registered, and the worker is stopped if a later step fails (Q3); `reset()` re-applies the page's
  starting scenarios (Q4); scenario options are checked at runtime — `once`, `detail`, the code's own field with
  its contract type (C1).
- Decision 10: lint also covers `import()` of the mocks (only `./mocks`, only in `src/lib/api.ts`) and bans msw and
  the mocks in `packages/live`'s runtime code (Q1, SEC3).

## Acceptance criteria → tests

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 the worker answers the page | `e2e/mocks.spec.ts` › "in mock mode the MSW worker answers a request from the page" | mock build; `window.__dropMocks.ready`; `fetch(MOCK_BASE_URL + "/me")` from the page → 200, `Selam_42` |
| 1 an override chosen by the test applies | › "a scenario set before the page loads applies" | `sessionStorage["drop.mocks"] = ["drop:NOT_FOUND"]` via `addInitScript` → `GET /drops/{galaxy}` → 404 `NOT_FOUND` |
| | › "a scenario applied at runtime applies, and reset() clears it" | `__dropMocks.use("join:JOIN_CLOSED")` → 409; `reset()` → 201 |
| | › "an unmocked API request fails without reaching a network, and is recorded" | `GET …/v1/nope` rejects; `__dropMocks.unhandled` lists it |
| | › "product images are served by the worker" | the Galaxy A17's `image` → 200 `image/svg+xml` |
| 1 the client waits for the worker | `apps/miniapp/src/lib/api.test.ts` › "mock mode: the first request starts the mocks and is sent only once they are ready; they start only once", "a failed start fails the request without sending it, and the next request tries again", "live mode (no startMocks) never waits and uses its base URL", "API_MODE is mock only when NEXT_PUBLIC_API_MODE says so" | fetch spy + a controllable `startMocks` |
| | `packages/api/src/client.test.ts` › "waits for ready before every request", "a ready that rejects fails the request as UNKNOWN without sending it" | |
| 2 unset → mock for dev, live for build; other values fail | `scripts/api-mode.test.mjs` › resolveApiMode › "unset is mock for next dev and live for next build", "an explicit mode wins", "anything else fails" | |
| | `e2e/dev.spec.ts` › "next dev with the mode unset serves the worker and starts the mocks" | `pnpm dev` (unset): `/mockServiceWorker.js` → 200; `__dropMocks.ready` |
| | `apps/miniapp/next.config.ts` evaluated by the static guard and by `api-mode.test.mjs` › "next.config inlines the resolved mode per phase" | |
| 2 a live build has no MSW code and no worker file | `pnpm verify` → `api-mode.mjs build live` → `check --expect live` | on the real build output |
| | `api-mode.test.mjs` › findMockCode › "finds the worker file anywhere in out/", "finds MSW's and our markers in any file", "a clean folder has none"; check › "--expect live fails on mock code", "--expect mock fails without the worker or without MSW code" | |
| | `pnpm verify` → `build mock` → `check --expect mock` | the detector still recognises the real MSW bundle |
| 2 (scope) out/ matches the built code | `api-mode.test.mjs` › finishBuild › "copies the worker into a mock build", "removes a stray worker from a live build"; dev › "copies the worker into public/ in mock mode and removes it in live mode" | |
| — the mocks are imported only lazily | `packages/config/eslint.test.ts` › "the mini-app imports msw and the mocks only in src/lib/mocks.ts", "src/lib/mocks.ts is never imported statically" | |
| 3 `pnpm verify` green on a fresh clone | fresh clone → `pnpm install --frozen-lockfile` → `pnpm verify` | output in report.md |

## Risks

- **Security (the main one)**: mock code or `window.__dropMocks` in a production build would let anyone script
  fake answers. Covered by DCE (spiked), the lint rule, the live check on the real output, and the reverse check on
  a mock build. The worker only intercepts when registered, which only mock code does; the live build has neither.
  `sessionStorage` scenarios exist only in the mock chunk. No token is logged (F01c).
- **A stale or mismatched worker**: copied from the installed `msw` on every dev start and mock build, so its
  checksum matches the library; `--expect mock` fails if it's missing.
- **Bundle** (perf-budget): the mock chunk is lazy, not in any route's first load; `pnpm size` runs on the live
  build, compared with F01c's 211.96–212.20 kB. `api.ts` adds the client to the providers' graph (openapi-fetch,
  ~6 kB raw) — measured, recorded.
- **The user's dev server**: Playwright's dev project reuses a running `pnpm dev`; if it runs in live mode the new
  dev assertion fails (said in report.md if it happens). A live `pnpm dev` removes the worker from `public/` that a
  mock dev in another checkout of the same folder would use — not a supported setup.
- **Tooling newer than my training** (MSW 3 browser API, Turbopack): read from the installed types and spiked.
- Money, live/clock, privacy, accessibility: not touched (no screen, no amount).

## Out of scope

Session and `getToken` (F02); the fake WS server and live ticket URL (F05); mock state across reloads (F04/F07);
admin mocks (F11); the production base URL, HTTPS rule and env-file location (F12); changing `.env.example`
(protected; decision 9).

## Sub-tasks

None: ~900 changed lines (tests included), one area.
