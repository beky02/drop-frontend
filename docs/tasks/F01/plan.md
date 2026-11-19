# F01 — plan

Branch `task/F01-monorepo-skeleton`. F01 is **split** (see Sub-tasks): this plan covers **F01a** in full.
F01b gets its own plan when `/task F01b` runs.

## Understanding

F01 turns this docs-only repo into a working pnpm + Turborepo monorepo: the telebirr mini-app as a Next.js
static export, the admin as a normal Next.js server app, stub packages in the KICKOFF §3 layout, and the
gates every later task relies on (`pnpm check`, `pnpm verify`, `pnpm screens`, size budget, boundaries,
CI). F01a builds the workspace, both apps and every gate. F01b adds the contract pipeline (`contract:sync`,
generated types), the `packages/api` client and the MSW mocks. Nothing a user sees is designed here: the
14 mini-app routes are placeholders that later tasks replace.

## Doc conflicts and decisions

**Plan gate (19 Nov 2026): approved.** Your answers:

1. **Node version: 22, as specced.** `.nvmrc` 22 and CI on 22; `engines: { node: ">=22.18" }` (the real
   floor: type stripping for `next.config.ts`, ESLint 10, Vitest 5) with `engine-strict`, so the Node 26 on
   this Mac runs it locally. (Node 26 was offered as Active LTS; declined.)
2. **Split F01 into F01a + F01b: yes** (Sub-tasks below).
3. **TypeScript: 6.0.3** (decision 3 below).

**Review round 1 (19 Nov 2026), your answer:** 4. **Fonts: the phone's Ethiopic font** (ADR-F07). No
Ethiopic web font; Inter stays; the size budget counts preloaded fonts. Replaces decision 11 for Amharic.

**Decisions (no conflict with a source; listed so you can veto):**

3. **Versions** (latest stable on npm, checked today; KICKOFF §2):

   | Package | Version | Note |
   | --- | --- | --- |
   | `next`, `eslint-config-next` | 16.4.6 | |
   | `react`, `react-dom` | 19.3.1 | `@types/react`, `@types/react-dom` 19.3.0 |
   | `tailwindcss`, `@tailwindcss/postcss`, `@tailwindcss/vite` | 4.3.5 | PostCSS in the apps, Vite plugin in Storybook |
   | `typescript` | **6.0.3, not 7.0.2** | TS 7's npm package no longer exposes the compiler API (`exports` is only `lib/version.cjs` + `unstable/*`); `typescript-eslint` needs `<6.1.0` and `openapi-typescript` `^5.x` |
   | `pnpm` | 12.21.0 | via `packageManager` + `manage-package-manager-versions=true`: your global pnpm 9.15.9 switches to 12 for this repo only, so kelalsport-web is untouched |
   | `turbo` | 2.11.13 | |
   | `eslint` / `typescript-eslint` / `eslint-plugin-boundaries` | 10.15.0 / 8.73.0 / 7.4.4 | flat config; Next 16 removed `next lint` |
   | `prettier` / `prettier-plugin-tailwindcss` | 3.10.1 / 0.8.1 | |
   | `vitest` / `vite` / `@vitejs/plugin-react` / `jsdom` | 5.1.1 / 8.3.8 / 6.3.0 / 31.0.1 | |
   | `@testing-library/react` / `jest-dom` / `user-event` | 16.3.3 / 8.0.0 / 14.6.13 | |
   | `@playwright/test` / `@axe-core/playwright` | 1.65.1 / 4.14.0 | |
   | `size-limit` / `@size-limit/file` | 14.3.0 | |
   | `storybook` / `@storybook/react-vite` | 10.6.7 | |
   | `@tanstack/react-query` / `use-intl` | 5.108.0 / 4.15.1 | |

   ESLint 10, Vitest 5, pnpm 12, Storybook 10, TS 6 and Next 16.4 are newer than my training data: each is
   configured from its own docs/README in `node_modules` after install, not from memory. If TS 6.0 breaks a
   tool, fall back to the latest 5.9 and record it.
4. **Package names.** Apps are `miniapp` and `admin` (so the spec's `pnpm --filter miniapp build` works
   as written); packages are `@drop/api`, `@drop/core-ts`, `@drop/live`, `@drop/ui`, `@drop/practice`,
   `@drop/i18n`, `@drop/telebirr`, `@drop/config`. Packages ship TypeScript source (no build step); the
   apps list them in `transpilePackages`.
5. **Static-export guard.** Next fails the build for Server Actions, cookies, proxy and dynamic segments,
   but only *warns* for `rewrites`/`redirects`/`headers` in `next.config`. CLAUDE.md rule 1 bans all of
   them, so `scripts/check-static-export.mjs` enforces the full list (source scan + config + `out/`), and
   ESLint bans `next/headers` and `next/server` in `apps/miniapp`.
6. **e2e runs against the static `out/`**, served by `scripts/serve-static.mjs` with nginx's
   `try_files $uri $uri.html $uri/` behaviour (F12's production config), not against `next dev`. That
   tests what ships. Only the AC-1 check uses `pnpm dev`.
7. **Size budget per route.** Next 16's build output no longer prints first-load sizes, so
   `.size-limit.mjs` reads each `out/**/index.html`, collects the scripts and stylesheets it loads, and
   gives size-limit one entry per route at 300 KB gzipped.
8. **Placeholder copy.** Each placeholder page shows one heading through `@drop/i18n`, reusing existing
   design copy keys where one exists (`common.nav.drops`, `settings.how`, `live.roomTitle`…); any missing
   key is added in both files. F02 seeds the full messages, `useT()` and the key check.
9. **Locale in F01a.** `I18nProvider` defaults to `am` and reads a cached locale (`drop.locale` in
   `localStorage`, wrapped in try/catch) so `pnpm screens` can capture `en`. F02 wires it to `/me`
   preferences (ADR-F05: "locale from /me preferences, cached locally").
10. **Admin copy.** The admin renders `en` (internal tool) through `@drop/i18n` under an `admin.*`
    namespace; the `am` values are `TODO(am)` until F11 decides whether the back office is bilingual.
11. **Fonts.** `next/font/google` self-hosts Inter at build time, so the build needs network access to
    Google Fonts. Fine for CI; F03 may vendor it. ~~Noto Sans Ethiopic via next/font~~ — replaced in review
    round 1 by the phone's own Ethiopic font (ADR-F07).
12. **Storybook** in `packages/ui` with one setup story that proves Tailwind works there. F03 adds the
    components and their stories.

**Settled, not raised:** TDD §1.2/§9/§12 (Vite + Preact, one monorepo) are superseded by ADR-F01 and by
TDD §12's own v1.2 note.

## Design

No contract operation, query, error code, idempotency key, ETB amount or live field is used in F01a.

**Workspace**

- Root: `package.json` (private; `packageManager`; `engines`; scripts call Turbo), `pnpm-workspace.yaml`
  (`apps/*`, `packages/*`), `turbo.json` (tasks `build`, `dev` persistent, `typecheck`, `lint`, `test`,
  each cached on its inputs), `.npmrc`, `.nvmrc`, Prettier config, root `eslint.config.mjs` and
  `vitest.config.ts` (projects per package + `scripts/`).
- `packages/config`: the shared ESLint flat config, tsconfig bases (`base`, `nextjs`, `library`), and the
  Vitest preset (jsdom + Testing Library + jest-dom).
- **Boundaries** (CLAUDE.md, enforced by `eslint-plugin-boundaries` + `no-restricted-imports`): apps →
  packages only; no app → app; no package → app; `core-ts` imports no React, no fetch helpers, and
  `Date.now()` is banned there (`no-restricted-properties`); `practice` → `core-ts`, `ui`, `i18n` only;
  `apps/miniapp` may not import `next/headers` or `next/server`; no default exports except Next pages and
  layouts (`import/no-default-export` with overrides).

**Mini-app (`apps/miniapp`)**

- `next.config.ts`: `output: 'export'`, `trailingSlash: true`, `images: { unoptimized: true }`,
  `transpilePackages`, `reactStrictMode` — and nothing else.
- `postcss.config.mjs` with `@tailwindcss/postcss`; `app/globals.css` imports `@drop/ui/styles.css`
  (`@import "tailwindcss"`, `@source` for the packages, an empty `@theme` that F03 fills).
- `app/layout.tsx`: `<html lang="am">`, Inter + Noto Sans Ethiopic via `next/font/google` as CSS
  variables, `<Providers>`. `app/providers.tsx` (client): `QueryClientProvider` (one client per app
  mount) and `I18nProvider`.
- One `page.tsx` per KICKOFF §3 route (14): `/`, `/welcome`, `/drop`, `/drop/wait`, `/drop/live`,
  `/drop/result`, `/practice`, `/claim`, `/wallet`, `/settings`, `/settings/how`, `/settings/fairness`,
  `/settings/limits`, `/settings/help`. The five `?id=` routes read it with `useSearchParams` inside
  `<Suspense>`. `src/routes.ts` lists route → frames for e2e and screenshot names.
- `src/features/` and `src/lib/` exist with a README naming what goes there (KICKOFF §3).

**Admin (`apps/admin`)**: Next.js server build on :3001, root layout, `/login` placeholder; `/` sends to
`/login` (server redirect is allowed here).

**Stub packages**: `api`, `core-ts`, `live`, `practice`, `telebirr` each get `package.json` (their
allowed dependencies only), `src/index.ts`, `README.md` stating the package's job and which task builds it.
`ui` adds `styles.css` and Storybook. `i18n` adds `I18nProvider` and the placeholder messages.

**Gates**

| Command | Runs |
| --- | --- |
| `pnpm check` | `turbo typecheck lint test` + static-export source guard |
| `pnpm check-changed` | `turbo typecheck lint --affected` |
| `pnpm verify` | `check` → `turbo build` → static guard on `out/` → `pnpm size` → `playwright test` (static: smoke + axe; dev: AC-1) |
| `pnpm screens [--grep]` | Playwright `screens` project → `e2e/screenshots/<route>-<state>-<am\|en>.png` at 360×800 |
| `pnpm size` | size-limit with the per-route config |
| `pnpm format` | Prettier write |
| `pnpm storybook` | Storybook for `packages/ui` |

Playwright: 360×800, Pixel 5 user agent, Chromium. CI (`.github/workflows/ci.yml`): `pnpm check` on push,
`pnpm verify` on pull requests, Node from `.nvmrc`, pnpm from `packageManager`.

**Build order (one commit each):** 1 workspace + config + Prettier · 2 boundaries lint + its tests ·
3 stub packages · 4 mini-app (layout, providers, 14 routes) · 5 admin · 6 static-export guard + tests ·
7 Playwright (static server, smoke + axe, dev check, screens) · 8 size-limit · 9 Storybook · 10 CI ·
11 fresh-clone run and report.

## Screens and states

F01a builds no design frame (`touches_ui: false`). The screenshot pipeline is proven on the placeholders:

| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| — | each of the 14 routes | placeholder | `e2e/screens.spec.ts` visits the route (`?id=demo` where needed) | `<route>-placeholder-am.png`, `-en.png` |
| — | admin `/login` | placeholder | `e2e/dev.spec.ts` (dev project) | not captured |

## Files

| File | Why |
| --- | --- |
| `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `.npmrc`, `.nvmrc` | workspace, pinned pnpm and Node, tasks |
| `pnpm-lock.yaml` | exact versions |
| `.prettierrc.json`, `.prettierignore` | formatting (the format-on-write hook uses it) |
| `eslint.config.mjs`, `vitest.config.ts` | root entry points (no root `tsconfig.json`: each package has its own) |
| `.gitignore` | add `.turbo`, `apps/*/out`, `apps/*/next-env.d.ts` as needed |
| `packages/config/{package.json,eslint.mjs,tsconfig/*.json,vitest.ts,README.md}` | shared config |
| `packages/config/eslint.test.ts` | boundaries proven (AC-3) |
| `packages/{api,core-ts,live,practice,telebirr}/{package.json,src/index.ts,README.md,tsconfig.json}` | stubs |
| `packages/ui/{package.json,styles.css,src/index.ts,README.md,tsconfig.json}` | Tailwind entry for the apps |
| `packages/ui/.storybook/{main.ts,preview.ts}`, `packages/ui/src/setup.stories.tsx` | Storybook |
| `packages/i18n/{package.json,src/index.ts,src/provider.tsx,src/messages/{am,en}.json,README.md}` | provider + placeholder strings |
| `packages/i18n/src/provider.test.tsx` | `am` default, cached locale, bad storage ignored |
| `apps/miniapp/{package.json,next.config.ts,postcss.config.mjs,tsconfig.json,next-env.d.ts}` | static-export app |
| `apps/miniapp/app/{layout.tsx,providers.tsx,globals.css}` | shell |
| `apps/miniapp/app/**/page.tsx` (14), `apps/miniapp/src/components/{RoutePlaceholder,IdPlaceholder}.tsx` | placeholders |
| `apps/miniapp/src/routes.ts` | route → frames list |
| `apps/miniapp/src/{features,lib}/README.md` | KICKOFF §3 layout |
| `apps/admin/{package.json,next.config.ts,postcss.config.mjs,tsconfig.json}`, `apps/admin/app/{layout.tsx,page.tsx,login/page.tsx,globals.css}` | admin skeleton |
| `scripts/check-static-export.mjs` + `scripts/check-static-export.test.mjs` + `scripts/__fixtures__/static-export/**` | rule 1 guard (AC-2) |
| `scripts/serve-static.mjs` + test | nginx-like static server for e2e |
| `.size-limit.mjs` | per-route budget |
| `playwright.config.ts`, `e2e/{smoke,a11y,dev,screens}.spec.ts` | e2e, axe, AC-1, screenshots |
| `.github/workflows/ci.yml` | CI |
| `README.md`, `CLAUDE.md` (Commands, if a command changes) | how to run |
| `docs/tasks/F01a/spec.md`, `docs/tasks/F01b/spec.md`, `docs/tasks/README.md`, `docs/tasks/F01/{spec,plan,report}.md` | split and status |

**Changed while implementing** (each with its reason):

- `turbo` **2.11.12** (not 2.11.13) and `@testing-library/jest-dom` **7.0.1** (not 8.0.0): pnpm 12 refuses versions
  published less than a day ago; `pnpm-workspace.yaml` now sets `minimumReleaseAge: 1440` explicitly (strict) instead of
  the silent exemptions pnpm added. jest-dom 7 supports Vitest ≥ 0.32.
- `pnpm-workspace.yaml` also approves one dependency build script, `esbuild` (`allowBuilds`); pnpm 12 blocks the rest.
- Added `packages/config/vitest-env.d.ts` (matcher types reach every package; pnpm's strict layout hides jest-dom
  elsewhere), `packages/config/vitest.config.ts` and `packages/i18n/vitest.config.ts`.
- Added `eslint-import-resolver-typescript` to `@drop/config` (the boundaries rule resolves `@drop/*` and `@/` imports).
- Added `e2e/routes.ts` (shared route/message helpers for the specs) and `apps/admin/app/login/SignInPlaceholder.tsx`
  (client component for the translated heading).
- `.size-limit.js` instead of `.mjs` (the root is `"type": "module"`); no `scripts/__fixtures__/`: the guard's tests
  build each case in a temp folder.
- `docs/` and `.claude/` added to `.prettierignore`: hand-authored sources and the design copy aren't reformatted.
- `playwright.config.ts`: the dev web server stops with SIGINT; a hard kill left both `next dev` processes running.
- **Package allow-lists in `packages/config/eslint.mjs` go beyond CLAUDE.md** (which only fixes apps → packages,
  no app → app, no package → app, core-ts pure, practice → core-ts/ui/i18n). Chosen from KICKOFF §3 and the specs so
  each package depends only on what its job needs: admin → api, core-ts, i18n, live, ui (no practice — ADR-F04 — and
  no telebirr bridge); api → core-ts; live → api, core-ts (ticket via the client, clock maths); ui → core-ts, i18n;
  i18n → core-ts; telebirr → nothing. A task that needs another edge adds it here with its reason.

**Review round 1 fixes** (report.md, Review findings): `turbo.json` transit dependencies (Q1); Amharic on the
phone's font and fonts counted in `.size-limit.js`, `noModule` skipped (P1, P2 — ADR-F07); `app/not-found.tsx` and
`notFound.title` (A1); `src/components/IdRoute.tsx` for the five `?id=` pages (Q3); lint bans on localStorage and on
network I/O in ui/practice (SEC4, Q6); the mini-app `build` runs the guard first (S1); `pageRoutes` skips `@slot` and
`_private` folders (Q8); a ROUTES ↔ pages test (S5); axe in both languages and on admin `/login` (A7); CI checkout
without persisted credentials and `pnpm/action-setup` pinned to a commit (SEC1); admin `poweredByHeader: false` (SEC2);
`engines >=22.18` with `engine-strict` (Q2); `@source not` for stories (P7); `lang="en"` on placeholder identifiers (A6);
`docs/decisions/ADR-F07-system-ethiopic-font.md`.

## Acceptance criteria → tests (F01a)

| AC | Test | How it proves it |
| --- | --- | --- |
| 1 `pnpm dev` serves both apps | `e2e/dev.spec.ts` › "pnpm dev serves the mini-app on :3000 and the admin on :3001" | Playwright `dev` project starts `pnpm dev` (reusing a running one); `GET :3000/` renders `<html lang="am">` with the Home placeholder, `GET :3001/login` renders the admin placeholder |
| 2 static export, no server features | `scripts/check-static-export.test.mjs` › one test per banned feature (Server Action, `cookies()`, `next/headers`, proxy/middleware, route handler, dynamic segment, rewrites/redirects/headers, missing `output: 'export'`) + "the real mini-app › has no server-only features" | each fixture fails the guard with the rule named; the real app passes |
| | `e2e/smoke.spec.ts` › "<route> is a static HTML page that renders in Amharic" and "<route> shows its heading in the HTML, before any JavaScript runs"; `scripts/check-static-export.test.mjs` › "lists every page in src/routes.ts, and nothing else" | after `turbo build`, each `src/routes.ts` route has `out/<route>/index.html` and loads from the static server |
| | Manual proof, recorded in report.md | add a temporary Server Action → `pnpm --filter miniapp build` fails (Next's error and the guard's), then remove it |
| 3 practice can't import api | `packages/config/eslint.test.ts` › "fails when packages/practice imports @drop/api (F01 AC-4, rule 6)", "…imports @drop/live", "lets packages/practice import core-ts, ui and i18n", "fails when one app imports the other", "fails when a package imports an app", "fails on a React import", "fails on Date.now() and new Date()", "fails when the mini-app imports next/headers (rule 1)" (18 tests in all) | ESLint Node API lints fixture text at the real paths; asserts the rule id |
| 4 `pnpm verify` green on a fresh clone | fresh `git clone` of the branch into the scratchpad → `pnpm install --frozen-lockfile` → `pnpm exec playwright install chromium` → `pnpm verify` | output recorded in report.md |
| 5 screenshots per route | `e2e/screens.spec.ts` | 28 PNGs exist after `pnpm screens`; opened and checked |
| — budget | `pnpm size` | every route < 300 KB gzipped; figures recorded |
| — a11y | `e2e/a11y.spec.ts` | axe: zero violations on every route |

## Risks

- **Tool majors newer than my training** (ESLint 10, Vitest 5, pnpm 12, Storybook 10, TS 6, Next 16.4):
  configure each from its installed docs; record any fallback.
- **Security** (security-reviewer runs): only npm-registry packages, exact versions in the lockfile;
  pnpm 12 blocks dependency install scripts by default — allow only what the build needs (listed in
  report.md); no secrets; `.env.example` unchanged; nothing `NEXT_PUBLIC_` beyond what exists.
- **Bundle budget**: React + Next runtime + TanStack Query + use-intl is the baseline every task builds
  on; measured per route now so later tasks have a "before" figure.
- **Accessibility**: `lang="am"` on `<html>`, one `h1` per placeholder, axe on every route.
- **Network-dependent build** (Google Fonts): CI needs internet; recorded as a gap if a build runs offline.
- Money, live/clock, privacy: not touched in F01a.

## Out of scope

All of F01b (contract sync, generated types, `packages/api` client, MSW, `NEXT_PUBLIC_API_MODE`); design
tokens and components (F03); i18n seeding, `useT()`, the key check and the language switch (F02); session
and telebirr bridge (F02); real screens (F04+); nginx config (F12); React Compiler; dependency-update bot.

## Sub-tasks

F01 is about 2,700 hand-written lines (lockfile and generated files excluded) across unrelated areas, so
it is split (`docs/tasks/F01a/spec.md`, `docs/tasks/F01b/spec.md`):

- **F01a — Workspace, apps and gates** (this run): spec AC 1, 2, 4, 5 for everything but the contract.
- **F01b — Contract sync, API client and MSW**: spec AC 3 and 5, plus the client and mock criteria.

F01 is done when both are; F02 and later depend on F01 as before.
