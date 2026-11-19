# F01 — report (F01a: workspace, apps and gates)

Branch `task/F01-monorepo-skeleton`. F01 is split (plan.md, Sub-tasks); this file covers **F01a**. F01b gets its
own report when it runs.

**Status: verified.** One review round: 2 MAJOR and 1 BLOCKER, all fixed with a test that fails without the fix;
11 MINOR fixed; 12 MINOR are follow-ups for the task that owns them. The full gate is green on a fresh clone.

## Review brief

- **Workspace** (`package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.npmrc`, `.nvmrc`): pnpm 12.21 pinned per repo,
  Turbo 2.11 with transit dependencies, Node ≥ 22.18 (`engine-strict`); `minimumReleaseAge: 1440` (strict) and one
  approved build script (esbuild).
- **Architecture rules** (`packages/config/eslint.mjs` + `eslint.test.ts`): boundaries per element with documented
  allow-lists, pure `core-ts`, no `next/headers`/`next/server` in the mini-app, no `localStorage` outside the locale
  cache, no network in `ui`/`practice`, named exports only. 18 tests lint snippets at real paths.
- **Mini-app** (`apps/miniapp`): static export config (its `build` runs the guard first), Inter only (Amharic on the
  phone's font, ADR-F07), providers (TanStack Query, `@drop/i18n`), 14 placeholder routes from `src/routes.ts`; the 5
  `?id=` routes go through `IdRoute` (Suspense fallback = the screen); a translated 404 page.
- **Admin** (`apps/admin`): server build, `/` → `/login` placeholder in English, no `X-Powered-By`.
- **Packages**: stubs for api, core-ts, live, practice, telebirr; `@drop/i18n` provider (am default, cached locale in
  `localStorage`, `<html lang>` kept in step); `@drop/ui` Tailwind entry + Storybook.
- **Gates** (`scripts/`, `e2e/`, `.size-limit.js`, `playwright.config.ts`, `.github/workflows/ci.yml`): static-export
  guard, nginx-like static server, smoke + axe (am and en) on every route, `pnpm dev` check, screenshots, per-route size
  budget counting fonts, CI.
- **Your decisions**: split F01; Node 22 as specced; TypeScript 6.0.3 (7.0 has no compiler API); Amharic on the phone's
  Ethiopic font (review round 1, ADR-F07).
- **Not done here**: everything in F01b (contract sync, API client, MSW); tokens/components (F03); i18n seeding (F02).

## Self-review

- Server is right / money / clock / idempotency: n/a — no data, amounts, clocks or actions in F01a.
- New values: each route's heading comes from its own `titleKey`; checked in all 28 screenshots and the smoke test.
- Async tests: e2e waits for the heading before asserting or running axe; unit tests render synchronously.
- Static export: guard passes on source and `out/`; `useSearchParams` only inside `<Suspense>`; 14 HTML files, each
  with its heading before any JS runs.
- Boundaries and privacy: practice imports nothing; no phone numbers anywhere.
- Copy: every visible string through `@drop/i18n` (am + en); no banned words. Not copy: the frame/task ids and the
  `?id=` echo on placeholders (identifiers, marked `lang="en" translate="no"`), the developer-only Storybook story.
  Admin `am` is `TODO(am)` (decision 10).
- Screens: 28 PNGs (14 routes × am/en), retaken after the font change, opened.
- Docs: plan.md Files list, test names and "Changed while implementing" match the code.

## Automated gate

| Check | Result | Command / note |
| --- | --- | --- |
| Typecheck, lint, package tests | PASS | `turbo run typecheck lint test` — 30/30 tasks; i18n 6 tests, config 18 tests |
| Script tests | PASS | `vitest run` — 35 tests (static-export guard 26, static server 9) |
| Prettier | PASS | `prettier --check .` |
| Static export (source) | PASS | `node scripts/check-static-export.mjs --source`, and again inside `pnpm --filter miniapp build` |
| Build | PASS | `turbo run build` — miniapp 14 static routes + 404; admin `/`, `/login` |
| Static export (out) | PASS | `node scripts/check-static-export.mjs --out` — 14 routes exported |
| Size budget | PASS | `pnpm size` — every route 211.8–212.0 kB of 300 kB, fonts counted, `noModule` excluded |
| e2e static | PASS | `playwright test --project=static` — 58 passed, 0 flaky (smoke 14, HTML heading 14, axe am 14 + en 14, 404, en switch) |
| e2e dev (AC-1) | PASS | `E2E_DEV=1 playwright test --project=dev` — 1 passed (incl. axe on admin `/login`); servers stopped afterwards |
| Fresh clone | PASS | clone → `pnpm install --frozen-lockfile` → `pnpm verify`, exit 0, every Turbo task a cache miss (see below) |
| Storybook | PASS | `pnpm --filter @drop/ui build-storybook`; the story's Tailwind classes and font stack are in its CSS |

Final `pnpm verify` (fresh clone of `27ecb0e`, after the review fixes; nothing from cache):

```
Tasks:    30 successful, 30 total   Cached: 0      (typecheck, lint, test: i18n 6, config 18)
Tests     35 passed (35)                           (scripts)
static export (source) OK: apps/miniapp, no server-only features.
Tasks:    2 successful, 2 total     Cached: 0      (build; the miniapp build re-runs the guard)
static export (out) OK: apps/miniapp, 14 routes exported.
size-limit: 14 routes, 211.77–212.01 kB of 300 kB (HTML + JS + CSS + preloaded fonts)
58 passed (4.2s)                                   (static: smoke, HTML heading, axe am + en, 404, en)
1 passed (7.3s)                                    (dev: both apps, axe on admin /login)
exit 0 — ports 3000 and 3001 free afterwards
```

**Size baseline** (for the next task's perf review), `/wallet/`, what a module-capable WebView downloads cold:
JS ≈ 155 kB (React + Next.js runtime ≈ 135 kB, use-intl + messages 12 kB, TanStack Query 7.5 kB, page < 1 kB),
CSS 2.9 kB, HTML 2.3 kB, Inter (latin, woff2) 48.5 kB — **≈ 212 kB per route; ≈ 88 kB left** for F02–F10. Before the
review the gate reported 199.6 kB while the real figure was ~406 kB (fonts uncounted, a never-fetched 39 kB `noModule`
polyfill counted).

**Installed versions** (lockfile; the plan's table plus the two release-age changes): next 16.4.6 · react, react-dom
19.3.1 · @types/react 19.3.0 · tailwindcss, @tailwindcss/postcss, @tailwindcss/vite 4.3.5 · typescript 6.0.3 · pnpm
12.21.0 · turbo 2.11.12 · eslint 10.15.0 · typescript-eslint 8.73.0 · eslint-config-next 16.4.6 · eslint-plugin-boundaries
7.4.4 · eslint-import-resolver-typescript 4.4.5 · prettier 3.10.1 · prettier-plugin-tailwindcss 0.8.1 · vitest 5.1.1 · vite
8.3.8 · @vitejs/plugin-react 6.3.0 · jsdom 31.0.1 · @testing-library/react 16.3.3 · @testing-library/jest-dom 7.0.1 ·
@playwright/test 1.65.1 · @axe-core/playwright 4.14.0 · size-limit 14.3.0 · storybook, @storybook/react-vite 10.6.7 ·
@tanstack/react-query 5.108.0 · use-intl 4.15.1. Second copies pulled in by dependencies: jest-dom 6.9.1 (Storybook's
own), eslint-import-resolver-typescript 3.10.1 (eslint-config-next's).

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 `pnpm dev` serves both apps | MET | `e2e/dev.spec.ts` › "pnpm dev serves the mini-app on :3000 and the admin on :3001" — passed |
| 2 static export, no server features; build fails on one | MET | 26 guard tests; `out/` check 14 routes; Server Action and `rewrites` proofs below |
| 3 practice can't import `@drop/api`; other boundaries | MET | `packages/config/eslint.test.ts` — 18 passed |
| 4 `pnpm verify` green on a fresh clone | MET | fresh clone run above, exit 0 |
| 5 `pnpm screens` writes am + en of every route | MET | `pnpm screens` — 28 passed, 28 PNGs in `e2e/screenshots/` |

**AC-2 proofs.** (1) A temporary `apps/miniapp/app/proof/page.tsx` with an inline `"use server"` action: `next build`
failed — "Server Actions are not supported with static export." (exit 1) — and the guard failed
`app/proof/page.tsx: [server-action]`. (2) A temporary `rewrites` in `apps/miniapp/next.config.ts`: Next alone only warns,
but `pnpm --filter miniapp build` now fails in the guard step (S1). Both removed; tree clean.

## Tests proven

Each test was green, then the behaviour it guards was broken once and the test failed (scratchpad `mutate.mjs`;
every unmutated command passes):

- eslint "practice imports @drop/api" — allowed `api` and `live` for practice.
- eslint "admin imports the practice bots" — allowed `practice` for admin.
- eslint "one app imports the other" — `default: "allow"`.
- eslint "Date.now() and new Date()" — renamed the restricted property.
- eslint "mini-app imports next/headers" — renamed the restricted path.
- eslint "lets the i18n provider read the cached locale" — removed the provider's exemption.
- guard "flags rewrites" — dropped `rewrites` from the config check.
- guard "flags server-action" — anchored the directive regex to column 0 (misses an inline action).
- guard "flags dynamic-segment" — required `[[` instead of `[`.
- guard "flags a route the export didn't write" — skipped the existence check.
- guard "lists every page in src/routes.ts" — removed `/settings/help` from ROUTES.
- static server "never serves a file outside the folder" — removed the root check. **First attempt missed**: the test
  asked for `/etc/passwd`, which doesn't exist next to the temp folder, so it passed either way; rewritten to aim at a
  real sibling file (`../secret.txt`), now caught.
- i18n "ignores a value that is not a supported locale" — accepted any cached value.
- i18n "sets <html lang>" — removed the effect.
- i18n "fixed locale over the cache" — swapped the precedence.

Review fixes (each test failed before its fix and passes after):

- Q1 — `turbo run build --filter=miniapp --dry=json`: before, `miniapp#build` had no dependencies and stayed a cache
  HIT after editing `packages/i18n/src/messages/en.json`; after, it depends on `miniapp#transit` and its hash changes
  for an edit in `@drop/i18n` (0ee36ccd → 61ba7438) or `@drop/ui` (→ 96ff8eb3), and returns when restored.
- P1/P2 — `pnpm size` with fonts counted and `noModule` skipped: 409.6 kB, **failed**, on the old layout; 211.8 kB,
  passed, with the Ethiopic web font removed.
- A1 — "an unknown path answers 404 with a translated page and a way back to Drops": without `app/not-found.tsx` the
  heading reads "404" (Next's English default); with it, "ይህ ገጽ አልተገኘም", one `<title>`, a link to Drops.
- Q3 — "<route> shows its heading in the HTML, before any JavaScript runs": failed on exactly the 5 `?id=` routes
  (empty `<body>`), passes with `IdRoute`'s fallback.
- Q8 — "dropping route groups and parallel-route slots", "ignores pages in private folders": failed (`/@modal/claim`,
  `/_parts`), pass after the `pageRoutes` fix.
- SEC4/Q6 — "fails on localStorage in an app or package", "fails when packages/ui fetches or imports a data library",
  "fails when packages/practice opens a socket": failed before the rules, pass after.
- S1 — `pnpm --filter miniapp build` with a temporary `rewrites`: fails in the guard step.

## Screens

No design frames in F01a (`touches_ui: false`). The screenshot pipeline runs on the placeholders:

| Screen | State | am | en | Note |
| --- | --- | --- | --- | --- |
| all 14 routes | placeholder | `<route>-placeholder-am.png` | `<route>-placeholder-en.png` | 360 × 800 at Pixel 5 density (990 × 2200 px); English in Inter; Amharic in the system Ethiopic font (desktop Chromium here, not Android); `?id=` shown on the 5 id routes |

## Review findings

Panel: spec-verifier, quality-reviewer, security-reviewer, a11y-i18n, perf-budget (design-match, money, live-clock and
contract-keeper not triggered: no frames, money, clock or API in F01a). Verdicts: spec PASS, security PASS, quality
FAIL, a11y-i18n FAIL, perf FAIL — all FAILs come from the BLOCKER/MAJOR rows below, now fixed.

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| P1 | perf-budget (also noted by spec, quality) | BLOCKER | Two preloaded fonts (Noto Sans Ethiopic 197.5 kB, Inter 48.5 kB) uncounted: real first load ~406 kB > 300 | Fixed: your decision, Amharic on the phone's font (ADR-F07); the budget counts preloaded fonts |
| Q1 | quality-reviewer | MAJOR | No Turbo `dependsOn`: package edits replay stale app build/typecheck/lint from cache | Fixed: transit dependencies + `globalDependencies` |
| A1 | a11y-i18n (also quality note) | MAJOR | Export ships Next's English 404 under `lang="am"` with two titles | Fixed: `app/not-found.tsx`, `notFound.title` (am + en), link to Drops |
| P2 | perf-budget | MINOR | Size check counts the `noModule` polyfill a WebView never fetches | Fixed in `.size-limit.js` |
| Q3 | quality (also A4, P6) | MINOR | `?id=` routes export an empty body until JS loads | Fixed: `IdRoute` with the screen as fallback; G1 skeleton → F04 |
| SEC1 | security | MINOR | CI: action by movable tag; checkout persists the token | Fixed: `pnpm/action-setup` pinned to a commit, `persist-credentials: false` |
| SEC2 | security | MINOR | Admin sends `X-Powered-By`, no security headers | Partly fixed: `poweredByHeader: false`; headers/CSP → follow-up (F11) |
| SEC4 | security (also Q6) | MINOR | `localStorage` only banned in core-ts; ui/practice may do network I/O | Fixed: lint rules + 3 tests |
| S1 | spec-verifier | MINOR | "Build fails" held for the gate, not for `next build` with rewrites | Fixed: the mini-app `build` runs the guard first |
| S2 | spec-verifier | MINOR | Per-package allow-lists beyond CLAUDE.md undocumented | Fixed: plan.md and `packages/config/README.md` |
| S3 | spec-verifier | MINOR | Plan Files list and test names didn't match the code | Fixed in plan.md |
| S4 | spec-verifier | MINOR | Installed versions not in the report | Fixed: "Installed versions" above |
| S5 | spec-verifier | MINOR | Nothing keeps `ROUTES` and the page files in step | Fixed: test + routes.ts comment |
| Q2 | quality | MINOR | `engines >=22` too low; gate proven on Node 26 only | Fixed: `>=22.18` + `engine-strict`; Node 22 run → Gaps |
| Q7 | quality | MINOR | dev.spec hard-codes copy | Fixed: reads the messages |
| Q8 | quality | MINOR | `pageRoutes` mishandles `@slot` and `_private` folders | Fixed + 2 tests |
| A6 | a11y-i18n | MINOR | Latin identifiers read with the Amharic voice | Fixed: `lang="en" translate="no"` |
| A7 | a11y-i18n | MINOR | axe only in `am`; admin `/login` unchecked | Fixed: axe am + en on every route, and on `/login` |
| P7 | perf-budget | MINOR | Storybook-only classes in the app CSS | Fixed: `@source not` stories |
| A2 | a11y-i18n | MINOR | Same `<title>` on every screen; route announcer silent | Follow-up: per-screen localised titles (F02/F03 convention) |
| A3 | a11y-i18n | MINOR | Admin `metadata.title` hard-coded | Follow-up: F11 (admin copy, decision 10) |
| A5 / Q4 | a11y-i18n, quality | MINOR | Cached `en` flashes Amharic until hydration | Follow-up: F02 decides with the `/me` locale |
| P3 | perf-budget | MINOR | Both locales' messages ship on every route | Follow-up: F02 (load `en` on demand) |
| P4 | perf-budget | MINOR | Runtime ICU parser (~11 kB) could be precompiled | Follow-up: F02 evaluates |
| P5 / Q5 | perf-budget, quality | MINOR | `QueryClient` defaults: 3 retries on coded errors, focus refetch | Follow-up: F01b sets the retry policy next to `toProblem()` |
| SEC3 | security | MINOR | `?id=` echoed unvalidated (content spoofing) | Follow-up: F04 adds `parseId()` with the contract's id format; the echo goes with the placeholders |

Notes: the reviewers flagged the two composed Amharic strings and the admin `TODO(am)` (Gaps), and the Google Fonts
build dependency (now Inter only).

## Gaps

- **Android rendering of Amharic** (ADR-F07) is not verified here: screenshots come from desktop Chromium on macOS, whose
  Ethiopic font is not Noto. The telebirr UAT run on real phones (F12) checks it.
- **Gate proven on Node 26 only** (this Mac); CI pins Node 22 (`.nvmrc`), which no run here has used.
- **CI not run**: the repo has no remote yet; `.github/workflows/ci.yml` is untested on GitHub.
- **Fresh clone reused this machine's pnpm store and Playwright browser cache**, so a cold download is unproven; CI
  will prove it. (Locally the first Chromium download timed out on this connection; `--only-shell` worked.)
- **ESLint 10 vs eslint-config-next's plugins** (`eslint-plugin-import` 2.32, `jsx-a11y` 6.10, `react` 7.37 declare
  ESLint ≤ 9): lint runs clean and the architecture rules are proven to fire; the React and a11y lint rules are not
  separately proven under ESLint 10.
- **Build needs Google Fonts** for Inter (next/font self-hosts it at build time); an offline build fails.
- **Three Amharic strings composed here** (`placeholder.welcome` "እንኳን ደህና መጡ", `placeholder.waiting` "መጠባበቂያ ክፍል",
  `notFound.title` "ይህ ገጽ አልተገኘም"); listed for the native copy review (F12).
- **Telemetry**: Turbo and Next.js collect anonymous usage data by default; CI turns it off, local machines don't.

## What changed

- A pnpm 12 + Turbo workspace with a one-day release-age guard, strict Node floor and cache keys that follow the
  workspace packages.
- The telebirr mini-app as a Next.js 16.4 static export (React 19.3, Tailwind 4.3): 14 placeholder routes, a translated
  404, `?id=` routes that render before JS, Inter only — and the admin skeleton.
- Architecture enforced in lint (boundaries, pure core-ts, static export, no localStorage, no network in ui/practice).
- Gates: static-export guard (also in the build), size budget per route counting fonts, smoke + axe in both languages,
  `pnpm dev` check, screenshots, Storybook, CI.

## Deviations from the design

- **Amharic font** (design-spec §2 "Noto Sans Ethiopic", F01 spec "next/font/google Inter + Noto Sans Ethiopic"):
  no Ethiopic web font; the phone's font renders Amharic — Noto Sans Ethiopic on Android, Kefa on iPhone, with the
  phone's weights. Source: your decision in review round 1, ADR-F07; reason: CLAUDE.md rule 10's 300 KB budget.

## Contract requests

None.

## Follow-ups

- F01b: `QueryClient` retry policy next to `toProblem()` (P5/Q5).
- F02: per-screen localised `<title>`s (A2); the cached-locale flash (A5/Q4); load `en` messages on demand (P3);
  evaluate precompiled ICU messages (P4).
- F04: `parseId()` for `?id=` with the contract's format (SEC3); the G1 skeleton in `IdRoute`'s fallback (Q3/A4/P6).
- F11: admin security headers and CSP before login (SEC2); admin copy and title through i18n (A3).
- F12: Amharic rendering on real Android and iPhone (ADR-F07); native review of the three composed strings.
