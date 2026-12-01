---
id: F56
title: "The mini-app's staging deploy on Vercel: a generated Build Output config (per-page CSP, security headers, /d/<code> to the API's share page) behind a thin vercel.json, the release build, the checks"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F55 (the PM, 1 Dec 2026)
depends_on: [F55]
frames: []
touches_money: false
touches_live: false
touches_ui: false
touches_api: false
touches_security: true # the CSP, the headers, the release build's checks
owns:
  - deploy/vercel/** # new: render-vercel.mjs (vercel.json from out/), README
  - deploy/nginx/render.mjs # shared helpers only (the page-hash reader), if F56 reuses them; nginx output unchanged
  - scripts/api-mode.mjs # the release checks, if the Vercel build calls them
  - package.json # a `build:vercel` script only
  - vercel.json # generated or a thin root file, as the plan decides
  - scripts/*vercel*.test.mjs # new
  - scripts/api-mode.test.mjs # the release check's loopback base (the lead, at the plan)
  - scripts/nginx-conf.test.mjs # the shared origin check's public-suffix wildcards (the lead, at the plan)
  - e2e/live-build.spec.ts # AC 2: a describe block under the Vercel config (the lead, at the plan)
  - .gitignore # `.vercel` (the Build Output, plan D1)
  - docs/tasks/F56/**
---
# F56 — The mini-app's staging deploy on Vercel

**Read first:** `deploy/nginx/README.md` and `render.mjs` (the four origins, the per-page script hashes, the headers,
the mock-build refusal: F39, F42), `scripts/api-mode.mjs` (`--release`, the https base: F12e), drop-backend's B28 (its
Render staging: the API, the live gateway as its own service, `WEB_HOST`, `SHARE_HOST`, `CORS_ORIGINS`), CLAUDE.md rule 1
(static export: no rewrites/redirects/headers in `next.config`; Vercel's own config is outside Next.js).

## Goal
The owner (1 Dec 2026): "the web deployement will be handled on vercel". drop-backend's B28 puts the API and the live
gateway on Render for a hosted staging (team testing, the demo); the mini-app's static export goes to Vercel. The owner
deploys; this task makes the deploy correct and safe, with the same guarantees the nginx kit gives.

## Scope
1. **The Vercel config generated after each build** (`deploy/vercel/render-vercel.mjs`, from `apps/miniapp/out`; Vercel's
   Build Output API, `.vercel/output/{static,config.json}`, as a committed root `vercel.json` is read before the build
   and holds only the build settings: plan D1): per page,
   the Content-Security-Policy with that page's own inline-script sha256 hashes (as the nginx kit's `map $uri`), the same
   four origins (API, live gateway, images, frame ancestors) required and checked, and nosniff, Referrer-Policy and
   Permissions-Policy on every path; `style-src-attr 'none'`; no `'unsafe-inline'`.
2. **Share links:** a Vercel rewrite `/d/:code` → the API's `/v1/share/:code` (drop-backend's B28: staging has no share
   server), the API origin from the same variable.
3. **The build on Vercel:** the monorepo settings (pnpm, the miniapp app, the Build Output `.vercel/output` from `apps/miniapp/out`), `build:release`
   with an `https:` `NEXT_PUBLIC_API_BASE_URL`, then the release checks (no MSW, no mock code, no sim) and the render; a
   mock build is refused.
4. **README** (`deploy/vercel/README.md`): the Vercel project settings, the env vars to set, the four origins for staging
   (from B28: the API's and the gateway's Render hosts), what drop-backend needs back (`WEB_HOST`, `SHARE_HOST` and
   `CORS_ORIGINS` = the Vercel host; preview deployments' hosts aren't in CORS unless added).
5. Tests: the generator's output per page (hashes match the pages' scripts), the refusals (a missing origin, a mock
   build, a wildcard over a public suffix), the rewrite; red first.

Out: deploying (the owner's); the production telebirr framing values (ops, BACKLOG §2); the nginx kit stays as it is (a
later self-hosted deploy can still use it); the legal pages (the owner's answer pending); speed work.

## Acceptance criteria
1. The Build Output config (`.vercel/output/config.json`) generated from a release build carries each page's own hashes; a test fails when a hash is wrong or a
   page has none; the mock-build and origin refusals each proven.
2. A local check that serves `out/` with the generated headers loads every route with no CSP violation (as the live
   project does for nginx), or the plan names how it's proven.
3. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: security, quality, spec.

## Notes
- **Staging origins (drop-backend's PM, 1 Dec 2026; placeholders until the owner's Blueprint step confirms them: Render
  adds a suffix when a name is taken):** API `https://drop-staging-api.onrender.com`; live gateway
  `wss://drop-staging-gateway.onrender.com` (tickets `wss://drop-staging-gateway.onrender.com/v1/live?ticket=…`); images:
  whatever hosts the API's product images use (ask drop-backend; `MEDIA_HOST` is its, for B23f). drop-backend's
  `CORS_ORIGINS` takes exact origins only (no patterns, no local hosts): only the Vercel production alias; `WEB_HOST`
  goes into the code SMS, whose length the API checks, so a short project name is better.
- Size M (~2 h). The Vercel host name (and a custom domain later) is the owner's: until known, the README and the
  generator take it as a variable.
