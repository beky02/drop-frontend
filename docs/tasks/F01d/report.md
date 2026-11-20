# F01d — report (API mode and the mock-free live build)

Branch `task/F01d-api-mode-mock-free`.

**Status: verifying.**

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
- **Your decision** (plan gate, 20 Nov 2026): approved; `.env.example` (protected, `NEXT_PUBLIC_API_MODE=mock`) stays.
- **Not done here**: session/`getToken` (F02), WS URL (F05), production base URL and env-file location (F12).
- **Size**: the live first load is 214.77–215.01 kB (F01c: 211.96–212.20): +2.8 kB, the real API client
  (openapi-fetch) now in the providers' graph. The mock chunk is lazy and only in mock builds.

## Automated gate

| Check | Result | Command / note |
| --- | --- | --- |
| Typecheck, lint, package tests | PASS | `turbo run typecheck lint test` — 30/30; api 314 (+6: `ready` 2, browser support 4), config 26 (+8 lint), miniapp 4 (new), live 16, i18n 6 |
| Script tests | PASS | `vitest run` — 70 (+17 `api-mode.test.mjs`) |
| Generated types, Prettier, static export (source) | PASS | as before |
| Live build | PASS | `pnpm build:live` — static export (out) 14 routes; `api mode (live) OK: no MSW code and no worker file in out/` |
| Size budget | PASS | `pnpm size` (live build) — 214.77–215.00 kB of 300 kB per route (F01c: 211.96–212.20; +2.8 kB: the API client) |
| Mock build | PASS | `pnpm build:mock` — static export (out) OK; `api mode (mock) OK: out/ has the MSW worker and the mocks` |
| e2e static (mock build) | PASS | 63 passed (58 + 5 `mocks.spec.ts`), 0 flaky |
| e2e dev | PASS | 2 passed (both apps; mode unset → mock); ports 3000/3001/4173 free before and after |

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
