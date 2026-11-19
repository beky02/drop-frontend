# F01 — report (F01a: workspace, apps and gates)

Branch `task/F01-monorepo-skeleton`. F01 is split (plan.md, Sub-tasks); this file covers **F01a**. F01b gets its
own report when it runs.

## Review brief

- **Workspace** (`package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.npmrc`, `.nvmrc`): pnpm 12.21 pinned per repo,
  Turbo 2.11, Node ≥ 22; `minimumReleaseAge: 1440` (strict) and one approved build script (esbuild).
- **Architecture rules** (`packages/config/eslint.mjs` + `eslint.test.ts`): boundaries per element, pure `core-ts`,
  no `next/headers`/`next/server` in the mini-app, named exports only. 14 tests lint snippets at real paths.
- **Mini-app** (`apps/miniapp`): static export config, Inter + Noto Sans Ethiopic, providers (TanStack Query,
  `@drop/i18n`), 14 placeholder routes from `src/routes.ts`; `?id=` routes use `useSearchParams` in `<Suspense>`.
- **Admin** (`apps/admin`): server build, `/` → `/login` placeholder in English.
- **Packages**: stubs for api, core-ts, live, practice, telebirr; `@drop/i18n` provider (am default, cached locale in
  `localStorage`, `<html lang>` kept in step); `@drop/ui` Tailwind entry + Storybook.
- **Gates** (`scripts/`, `e2e/`, `.size-limit.js`, `playwright.config.ts`, `.github/workflows/ci.yml`): static-export
  guard, nginx-like static server, smoke + axe on every route, `pnpm dev` check, screenshots, per-route size budget, CI.
- **Risk**: supply chain (new toolchain, pnpm 12 settings), `localStorage` in the i18n provider, the 200 kB framework
  baseline (two thirds of the budget), ESLint 10 with plugins that declare ≤ 9.
- **Your decisions** (plan gate): split F01; Node 22 as specced; TypeScript 6.0.3 (7.0 has no compiler API).
- **Not done here**: everything in F01b (contract sync, API client, MSW); tokens/components (F03); i18n seeding (F02).

## Self-review

- Server is right / money / clock / idempotency: n/a — no data, amounts, clocks or actions in F01a.
- New values: each route's heading comes from its own `titleKey`; checked in all 28 screenshots and the smoke test.
- Async tests: e2e waits for the heading before asserting or running axe; unit tests render synchronously.
- Static export: guard passes on source and `out/`; `useSearchParams` only inside `<Suspense>`; 14 HTML files.
- Boundaries and privacy: practice imports nothing; no phone numbers anywhere.
- Copy: every visible string through `@drop/i18n` (am + en); no banned words. Not copy: the frame/task ids and the
  `?id=` echo on placeholders (identifiers), the developer-only Storybook story. Admin `am` is `TODO(am)` (decision 10).
- Screens: 28 PNGs (14 routes × am/en), all opened.
- Docs: plan.md Files list updated with what changed while implementing (and why).

## Automated gate

| Check | Result | Command / note |
| --- | --- | --- |
| Typecheck, lint, package tests | PASS | `turbo run typecheck lint test` — 30/30 tasks; i18n 6 tests, config 14 tests |
| Script tests | PASS | `vitest run` — 33 tests (static-export guard 24, static server 9) |
| Prettier | PASS | `prettier --check .` |
| Static export (source) | PASS | `node scripts/check-static-export.mjs --source` |
| Build | PASS | `turbo run build` — miniapp 14 static routes + `/_not-found`; admin `/`, `/login` |
| Static export (out) | PASS | `node scripts/check-static-export.mjs --out` — 14 routes exported |
| Size budget | PASS | `pnpm size` — every route 199.6–199.7 kB gzipped of 300 kB |
| e2e static (smoke + axe) | PASS | `playwright test --project=static` — 30 passed, 0 flaky |
| e2e dev (AC-1) | PASS | `E2E_DEV=1 playwright test --project=dev` — 1 passed; servers stopped afterwards |
| Fresh clone | PASS | clone → `pnpm install --frozen-lockfile` → `pnpm verify`, exit 0, all Turbo tasks cache misses |
| Storybook | PASS | `pnpm --filter @drop/ui build-storybook`; the story's Tailwind classes and font stack are in the CSS |

Final `pnpm verify` (fresh clone of `0d23259`):

```
Tasks:    30 successful, 30 total          (typecheck, lint, test)
Tests     33 passed (33)                   (scripts)
static export (source) OK: apps/miniapp, no server-only features.
Tasks:    2 successful, 2 total            (build)
static export (out) OK: apps/miniapp, 14 routes exported.
size-limit: 14 routes, 199.62–199.70 kB gzipped, limit 300 kB
30 passed (2.5s)                           (static: smoke + axe)
1 passed (7.2s)                            (dev)
exit 0
```

**Size baseline** (for the next task's perf review), `/wallet/`, gzipped: React + Next.js runtime chunks ≈ 175 kB;
use-intl + messages 12.1 kB; TanStack Query 7.5 kB; CSS 2.9 kB; HTML 2.3 kB. Total 199.6 kB — later tasks have about
100 kB for all features.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 `pnpm dev` serves both apps | MET | `e2e/dev.spec.ts` › "pnpm dev serves the mini-app on :3000 and the admin on :3001" — passed (fresh clone and local) |
| 2 static export, no server features; build fails on one | MET | 24 guard tests pass; `out/` check: 14 routes; manual proof below |
| 3 practice can't import `@drop/api`; other boundaries | MET | `packages/config/eslint.test.ts` — 14 passed |
| 4 `pnpm verify` green on a fresh clone | MET | fresh clone run above, exit 0 |
| 5 `pnpm screens` writes am + en of every route | MET | `pnpm screens` — 28 passed, 28 PNGs in `e2e/screenshots/` |

**AC-2 manual proof.** Added `apps/miniapp/app/proof/page.tsx` with an inline `"use server"` action used by a form:
`next build` failed — "Server Actions are not supported with static export." (exit 1) — and
`check-static-export.mjs --source` failed — `app/proof/page.tsx: [server-action]` (exit 1). Removed; tree clean.

## Tests proven

Each test was green, then the behaviour it guards was broken once and the test failed (scratchpad `mutate.mjs`;
every unmutated command passes):

- eslint "practice imports @drop/api" — allowed `api` and `live` for practice.
- eslint "admin imports the practice bots" — allowed `practice` for admin.
- eslint "one app imports the other" — `default: "allow"`.
- eslint "Date.now() and new Date()" — renamed the restricted property.
- eslint "mini-app imports next/headers" — renamed the restricted path.
- guard "flags rewrites" — dropped `rewrites` from the config check.
- guard "flags server-action" — anchored the directive regex to column 0 (misses an inline action).
- guard "flags dynamic-segment" — required `[[` instead of `[`.
- guard "flags a route the export didn't write" — skipped the existence check.
- static server "never serves a file outside the folder" — removed the root check. **First attempt missed**: the test
  asked for `/etc/passwd`, which doesn't exist next to the temp folder, so it passed either way; rewritten to aim at a
  real sibling file (`../secret.txt`), now caught.
- i18n "ignores a value that is not a supported locale" — accepted any cached value.
- i18n "sets <html lang>" — removed the effect.
- i18n "fixed locale over the cache" — swapped the precedence.

## Screens

No design frames in F01a (`touches_ui: false`). The screenshot pipeline runs on the placeholders:

| Screen | State | am | en | Note |
| --- | --- | --- | --- | --- |
| all 14 routes | placeholder | `<route>-placeholder-am.png` | `<route>-placeholder-en.png` | 360 × 800 at Pixel 5 density (990 × 2200 px); Amharic in Noto Sans Ethiopic, English in Inter; `?id=` shown on the 5 id routes |

## Review findings

_Filled in after the panel (spec-verifier, quality-reviewer, security-reviewer, a11y-i18n, perf-budget)._

## Gaps

- **CI not run**: the repo has no remote yet; `.github/workflows/ci.yml` is untested on GitHub (pnpm 12 via
  `pnpm/action-setup@v6`, Playwright `--with-deps`).
- **Fresh clone reused this machine's pnpm store and Playwright browser cache**, so it didn't prove a cold download;
  CI will.
- **ESLint 10 vs eslint-config-next's plugins** (`eslint-plugin-import` 2.32, `jsx-a11y` 6.10, `react` 7.37 declare
  ESLint ≤ 9): lint runs without errors and the boundary rules are proven to fire; the React and a11y lint rules are not
  separately proven under ESLint 10.
- **Build needs Google Fonts** (next/font self-hosts at build time); an offline build fails.
- **Two Amharic strings composed here** (`placeholder.welcome` "እንኳን ደህና መጡ", `placeholder.waiting` "መጠባበቂያ ክፍል",
  the latter from the design's "ወደ መጠባበቂያ ክፍል"); placeholders only, but listed for the native review (F12).
- **Telemetry**: Turbo and Next.js collect anonymous usage data by default; CI turns it off, local machines don't.
