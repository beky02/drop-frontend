# F01d — report (API mode and the mock-free live build)

Branch `task/F01d-api-mode-mock-free`.

**Status: verified.** One review round: 3 MAJOR (spec, security, quality — two shared), 0 BLOCKER, all fixed with a
test that fails without the fix; 14 MINOR fixed, 3 follow-ups for F02. The gate is green on a fresh clone.

## Review brief

- **Mode** (`scripts/api-mode.mjs`, `apps/miniapp/next.config.ts`): `resolveApiMode()` — unset is `mock` under
  `next dev`, `live` under `next build`, anything else fails the build; next.config inlines the result via `env`, and
  (mock mode only) aliases `msw/browser` to its file because Turbopack can't resolve msw's `"./browser"` export.
- **Worker file and the check** (`scripts/api-mode.mjs`, mini-app `dev`/`build` scripts, root `build:live`/
  `build:mock`/`verify`/`screens`): the dev script copies `mockServiceWorker.js` into `public/` (mock) or removes it;
  after `next build`, `out/` gets the worker iff the built code has MSW code; `check --expect live|mock` scans `out/`.
- **The app's client** (`apps/miniapp/src/lib/{api,mocks}.ts`, `app/providers.tsx`, `packages/api/src/client.ts`):
  `createApiClient({ ready })`; in mock mode every request waits for the worker; the mocks load by a lazy `import()`
  behind the inlined mode (a live build drops it — spiked, then proven on the real output).
- **Browser entry** (`packages/api/src/mocks/browser.ts`, `browser-support.ts`): `startMockWorker()`, images,
  `sessionStorage["drop.mocks"]` scenarios, `window.__dropMocks`. **Lint** (`packages/config/eslint.mjs`): msw and
  the mocks only in `src/lib/mocks.ts`, which is never imported statically. **e2e**: `e2e/mocks.spec.ts`, `dev.spec.ts`.
- **Where the risk is**: anything that lets mock code or `window.__dropMocks` into a live build (the DCE branch in
  `api.ts`, the lint rule, the marker list in `api-mode.mjs`); the worker/out sync; the `ready` gate.
- **Review round 1** (`db625ba`): builds fail closed; the check sees the mock server itself; the worker refuses
  unmocked requests; scenario options checked at runtime; a live-build browser smoke.
- **Your decision** (plan gate, 20 Nov 2026): approved; `.env.example` (protected, `NEXT_PUBLIC_API_MODE=mock`) stays.
- **Not done here**: session/`getToken` (F02), WS URL (F05), production base URL and env-file location (F12).
- **Size**: the live first load is 214.68–214.91 kB (F01c: 211.96–212.20): +2.7 kB, the real API client
  (openapi-fetch) now in the providers' graph. The mock chunk is lazy and only in mock builds.

## Automated gate

Final run (after review round 1), fresh clone of `c531415` → `pnpm install --frozen-lockfile` → `pnpm verify`,
nothing cached, exit 0; the local run gave the same figures.

| Check | Result | Command / note |
| --- | --- | --- |
| Typecheck, lint, package tests | PASS | `turbo run typecheck lint test` — 30/30; api 315 (+7: `ready` 2, browser support 4, scenario options 1), config 34 (+16 lint), miniapp 4 (new), live 16, i18n 6 |
| Script tests | PASS | `vitest run` — 76 (+23 `api-mode.test.mjs`) |
| Generated types, Prettier, static export (source) | PASS | as before |
| Live build | PASS | `pnpm build` — clean `out/`, static export (out) 14 routes, `api mode (live) OK: no MSW code and no worker file in out/` |
| Size budget | PASS | `pnpm size` (live build) — 214.68–214.91 kB of 300 kB per route (F01c: 211.96–212.20; +2.7 kB: the API client in the providers) |
| e2e live | PASS | `playwright test --project=live` — 14 passed (every route boots with no mocks) |
| Mock build | PASS | `pnpm build:mock` — static export (out) OK, `api mode (mock) OK: out/ has the MSW worker and the mocks` |
| e2e static (mock build) | PASS | 65 passed (58 + 7 `mocks.spec.ts`), 0 flaky |
| e2e dev | PASS | 2 passed (mode unset → mock); ports 3000/3001/4173 free before and after |
| Fresh clone | PASS | `c531415` (final) and `d1a1889` (before review) — exit 0, 0 of 30 + 3 Turbo tasks from cache |

```
Tasks:    30 successful, 30 total   Cached: 0      (typecheck, lint, test: api 315, live 16, config 34, i18n 6, miniapp 4)
Tests     76 passed (76)                           (scripts)
api mode (live) OK: no MSW code and no worker file in out/.
size-limit: 14 routes, 214.68–214.91 kB of 300 kB
14 passed (2.9s)                                   (live)
api mode (mock) OK: out/ has the MSW worker and the mocks.
65 passed (4.1s)                                   (static, mock build)
2 passed (11.5s)                                   (dev)
exit 0
```

**Size** for the next perf review: 214.68–214.91 kB per route (live).

## Self-review

- Server is right / money / clock / idempotency: n/a — no screen, no amount, no countdown, no write; the `ready` gate
  only delays requests, it never answers one.
- New values: `API_MODE` is read only in `api.ts` (base URL, `ready`, the lazy import); `NEXT_PUBLIC_API_MODE` only in
  `next.config.ts` (resolved) and `api.ts` (inlined); `NEXT_PUBLIC_API_BASE_URL` only in `api.ts` (live).
- Async tests: the client and app tests wait on a gate they open themselves and assert nothing was sent before; the
  e2e tests wait for `window.__dropMocks.ready` before any request.
- Static export: next.config is a phase function with only export-safe keys (+ `env`, + `turbopack` in mock mode);
  the guard passes on source and both builds' `out/` (14 routes).
- Boundaries and privacy: the mini-app imports `@drop/api/mocks/browser` only in `src/lib/mocks.ts` (lint);
  `window.__dropMocks` exists only in the lazy mock chunk (the live check's `__dropMocks` marker); the log it exposes
  is F01c's redacted one; no phone number or token handled.
- Copy: no user-facing string; one developer-facing `console.error` when the mock worker fails to start.
- Screens: none (`touches_ui: false`); smoke and axe now run on the mock build.
- Docs: plan Files list ("Changed while implementing") and the AC → tests table match the code.

## Tests proven

Each new test was green, then the behaviour it guards was broken once (scratchpad `mutate/`; the tree was clean
after every batch):

- `scripts/api-mode.test.mjs`: unset → live for dev; any value accepted; next.config treating every phase as dev; the
  `__dropMocks` marker dropped; the worker recognised only at the root; live check ignoring markers; mock check not
  requiring the worker; live dev keeping the worker; finish-build never copying the worker; finish-build keeping a
  stray worker — 10/10 caught (two first runs didn't start: their `-t` filters began with `--` and were read as
  options; re-run with plain filters: caught).
- `packages/api`: `ready` not awaited; a failed `ready` swallowed; unknown scenario names accepted; a look-alike prefix
  treated as the API; an image answered for any URL — 5/5 caught.
- `apps/miniapp/src/lib/api.test.ts`: requests not waiting for the mocks; a failed start never retried; live mode on
  the mock base URL — 3/3 caught.
- `packages/config/eslint.test.ts`: msw and the mocks allowed anywhere; `src/lib/mocks.ts` importable statically; no
  exception for `src/lib/mocks.ts` — 3/3 caught.
- **Built output** (`pnpm run build:live` after the change): the mock `import()` taken out of its mode branch in
  `api.ts` → the live build itself fails (Turbopack can't resolve `msw/browser` without the mock-mode alias) — safe,
  but not the check's proof. With the alias also forced on, the leaking live build compiles, and the check fails it:
  `out/mockServiceWorker.js: the MSW worker must not ship in a live build.` and
  `out/_next/static/chunks/2dcioxfjbjgrp.js: MSW or mock code must not ship in a live build.` — caught. The reverse,
  unmutated: `check --expect live` run on a real mock build fails on the same two files (Phase 2).
- **`e2e/mocks.spec.ts`** (each after a fresh `build:mock`, `--retries=0`): `sessionStorage` scenarios not applied;
  unhandled API requests not recorded; no image handler; the worker answering another base URL — 4/4 caught.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 in mock mode the worker answers the page, an override applies, the client waits | MET | `e2e/mocks.spec.ts` 7 passed on the mock build (worker answers `/me`; `drop:NOT_FOUND` from `sessionStorage` → 404; `join:JOIN_CLOSED` at runtime → 409, `reset()` → 201; `reset()` keeps the starting scenarios; an unmocked request refused with a 500 and no service-worker network request; a bad list registers no worker; images); the waiting: `apps/miniapp/src/lib/api.test.ts` 4 passed, `packages/api/src/client.test.ts` › ready 2 passed (no page request goes through `api` yet — plan decision 11; F02's first request adds that e2e) |
| 2 a live build has no MSW code or worker; unset → mock for dev, live for build | MET | `pnpm build` → `api mode (live) OK`; `scripts/api-mode.test.mjs` 23 passed; `check --expect live` fails a real mock build (worker + mock chunk) and a leaking live build; `e2e/live.spec.ts` 14 passed on the live build (no `__dropMocks`, no service worker, `/mockServiceWorker.js` 404, no request to the mock host, no console error); `e2e/dev.spec.ts` › "next dev with the mode unset serves the worker and starts the mocks" passed |
| 3 `pnpm verify` green on a fresh clone | MET | fresh clone of `c531415` (final), exit 0, nothing cached (Automated gate); also `d1a1889` before the review |

## Screens

None: `touches_ui: false`. Smoke and axe run on the mock build; the new live smoke (`e2e/live.spec.ts`) loads every route of the live build.

## Review findings

Panel: spec-verifier, quality-reviewer, security-reviewer, perf-budget, contract-keeper (money, live-clock,
design-match, a11y-i18n not triggered: no money, clock, UI or i18n code). Verdicts: perf, contract PASS; spec FAIL
(S1), security FAIL (SEC1), quality FAIL (Q1, Q2) — all MAJOR fixed in `db625ba` (+ the clean CLI message after it),
each with a test that fails without it. No BLOCKER, so no re-review.

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| S1 | spec | MAJOR | AC 3 had no fresh-clone evidence in the report yet | Fixed: the fresh clone of `d1a1889` (and of the final commit) is recorded |
| SEC1 | security (also quality Q2) | MAJOR | `pnpm build` (the README's production build) never failed a mock build: `finish-build` added the worker and exited 0; no clean `out/`; Turbo didn't hash `.env*` or the scripts | Fixed in db625ba: `finish-build` fails closed unless the shell set mock; `pnpm build` = clean + checked live build; Turbo `inputs` `.env*`, `globalDependencies` both scripts |
| Q1 | quality (also security SEC3) | MAJOR | The markers only caught MSW's browser code and ours; the mock server alone (handlers, fixtures, msw core) passed `--expect live`; lint missed `import()` and the packages | Fixed in db625ba: `__dropMockApi__` (in every mock server) and `api.drop.test` markers; lint on `import()` (only `./mocks` from `api.ts`) and in `packages/live` |
| C2 | contract (also security SEC2) | MINOR | `defaults.error()` only prints: an unmocked API request was passed through to the network (it failed only by DNS) | Fixed: the callback throws → the worker answers 500 naming it; the e2e asserts no service-worker request |
| C1 | contract | MINOR | Scenario options from `sessionStorage`/`__dropMocks.use()` were unchecked (could invent a code, a field, a status) | Fixed: checked at runtime in `scenarioHandler` (once, detail, the code's own field and type) |
| C3 | contract (also quality Q10) | MINOR | The e2e redeclared `__dropMocks` by hand | Fixed: a type import from `browser.ts` |
| Q3 | quality (also security note) | MINOR | A bad `sessionStorage` list threw after the worker started, leaving a worker and a retry loop | Fixed: parsed and checked before registering; the worker stopped on a later failure |
| Q4 | quality (also contract note) | MINOR | `reset()` dropped the page's starting scenarios | Fixed: re-applied on reset (e2e) |
| Q5 | quality | MINOR | Nothing proved "started once" after a successful start | Fixed: a third request after the start |
| Q6 | quality | MINOR | Real-timer sleeps; a dead `calls` counter | Fixed: `vi.waitFor`; removed |
| P1 | perf (also quality Q7) | MINOR | `createAppApi` took the mode at runtime, so the mock URL and gate stayed in the live chunk; the comments overclaimed | Fixed: chosen at module level; `api.drop.test` is now a live-build marker |
| P3 | perf | MINOR | `pnpm size` alone after a mock build measured the mock build | Fixed: `.size-limit.js` refuses a mock `out/` |
| Q10 | quality | MINOR | The build that ships had no browser run | Fixed: `e2e/live.spec.ts` (project `live`) in `pnpm verify`, before the mock build |
| S2 | spec | MINOR | Some AC → tests names didn't match the code | Fixed in plan.md |
| P2 | perf | MINOR | The client sits in every route's first load (+2.8 kB) though nothing calls it until F02 | Follow-up (F02): keep it there only if the session lives in the root |
| Q8 | quality (also security SEC4) | MINOR | A live build without `NEXT_PUBLIC_API_BASE_URL` talks plaintext to `http://localhost:8000/v1` | Follow-up (F02, before tokens exist; F12 owns the HTTPS rule per the spec) |
| Q9 | quality | MINOR | A request held back by `ready` (or a failing `getToken`) is `UNKNOWN`, read as "outcome unknown" | Follow-up (F02): a "not sent" class next to `isOutcomeUnknown` |

Notes (no decision needed): `log` stays valid after `reset()` (cleared in place); `onUnhandledFrame` ignores WebSocket
frames until F05; the mock db lives in page memory (a reload resets it; F04/F07); smoke and axe stay on the mock build
(plan decision 5) with the live smoke added; the `.env.local` scenario in SEC1 turned out not to produce a mock build
at all here — `next.config` resolves the mode before Next's env file can influence it and inlines it via `env` (see Fix
proofs) — the fail-closed guard covers it anyway.

## Fix proofs

Each new test was run against the code before its fix (`d1a1889`, scratchpad `before-d-fixes.txt`), then after
(`db625ba`):

| Finding | Test | Before | After |
| --- | --- | --- | --- |
| SEC1 | api-mode › "finish-build: fails closed on MSW code when the shell's mode is undefined / "" / "live"" | `expected [Function] to throw an error` | pass |
| SEC1 (real build) | providers importing `MOCK_BASE_URL` (a leak) → `pnpm build` | — | `api mode FAILED: This build has mock code (_next/static/chunks/26alm85zfu7x0.js) but the shell didn't ask for NEXT_PUBLIC_API_MODE=mock…`, exit 1 |
| SEC1 (.env.local) | `apps/miniapp/.env.local` with `NEXT_PUBLIC_API_MODE=mock`, shell unset → `pnpm build` (file removed afterwards) | — | not cached (the new `inputs`), and a clean live build: the mode can't come from that file |
| Q1 | api-mode › "finds the marker __dropMockApi__ / api.drop.test…", "--expect live fails on the mock server alone…" | `expected [] to deeply equal [ '_next/static/chunks/x.js' ]` | pass |
| Q1 (lint) | eslint › "the mocks are loaded with import() (…) only from src/lib/api.ts", "src/lib/api.ts may load ./mocks…", "packages/live never imports …" | `expected [] to include 'no-restricted-syntax'` / `'no-restricted-imports'` | pass |
| C2 | e2e › "an unmocked API request is refused by the worker (500) without reaching a network…" | the service worker sent `https://api.drop.test/v1/no-such-operation` to the network | pass (500 naming the request; none sent) |
| Q4 | e2e › "reset() keeps the scenarios the page started with" | fail | pass |
| Q3 | e2e › "a bad scenario list stops the mocks before any worker is registered, and says why" | a registration was left | pass |
| C1 | store › "scenario options are checked at runtime…" | `{"code":"GONE"}: expected [Function] to throw an error` | pass |
| Q5 | api › "…they start only once" | (new signature) — proven by mutation: the start cleared on success (`.finally`) → the third request starts the mocks again and waits: caught (timeout) | pass |
| Q10 | live › "/… boots without the mocks" | — | mutation (a `console.error` on mount): 14 failed; restored: 14 passed |
| P1 | the live build with the `api.drop.test` marker | the live chunk held `"https://api.drop.test/v1"` (perf and quality reviewers, Turbo cache `41d9ba03b76ac872`) | `api mode (live) OK` with the marker |
| P3 | `pnpm size` after `pnpm build:mock` | measured the mock build | `apps/miniapp/out is a mock build: run pnpm build (live) before pnpm size.` |

## Gaps

- **No page request goes through the app's client yet**: the `ready` gate is proven by unit tests; F02's first
  request (sign-in) should add the e2e where the page's own `api` call is answered by the worker.
- **Bare `next build`** (not `pnpm build`) skips `finish-build`; a dev session's `public/mockServiceWorker.js` would be
  copied into that `out/`. Unsupported; `check --expect live` before any deploy catches it (F12 follow-up).
- **The real telebirr WebView**: service workers and mock mode are proven in Playwright's Chromium only (mock mode never
  ships).
- **CI not run**: no remote yet; proven locally and on fresh clones.

## What changed

- `NEXT_PUBLIC_API_MODE` (`scripts/api-mode.mjs`, `next.config.ts`): unset is mock for `next dev` and live for a
  build, anything else fails; inlined, so a live build drops the mock side entirely.
- The mini-app's one client (`src/lib/api.ts`) waits for the MSW worker in mock mode; `@drop/api/mocks/browser`
  serves F01c's mocks with `sessionStorage`/`window.__dropMocks` scenarios and refuses unmocked API requests.
- Builds fail closed: `pnpm build` is a clean, checked live build; `finish-build` refuses mock code the shell didn't ask
  for; the check scans `out/` for MSW's, the mock server's and our markers; Turbo hashes `.env*` and the scripts.
- `pnpm verify`: live build → mock-free check → size → live browser smoke → mock build → e2e; lint keeps the mocks
  behind `src/lib/api.ts`'s lazy import and out of `packages/live`.

## Deviations from the design

None (no UI).

## Contract requests

None.

## Follow-ups

- **F02**: keep the client in the root providers only if the session lives there (P2); require an `https:`
  `NEXT_PUBLIC_API_BASE_URL` for a production-phase live build before tokens exist (Q8/SEC4; F12 owns the rule); a
  "not sent" class for a request `ready` or `getToken` held back (Q9); the first e2e through the app's client.
- **F05**: the fake WS server and its ticket URL (`MOCK_LIVE_URL`); the worker ignores WebSocket frames until then.
- **F12**: `node scripts/api-mode.mjs check apps/miniapp --expect live` right before any deploy (a step after `pnpm
  verify` would find the mock build in `out/`); the env-file location (`.env.example` sets mode=mock, decision 9).
