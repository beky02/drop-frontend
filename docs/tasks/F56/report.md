# F56 report: the mini-app's staging deploy on Vercel

## Review brief
- **The generator** (`deploy/vercel/render-vercel.mjs`, new): writes Vercel's Build Output (`.vercel/output/static/` + a
  version-3 `config.json`) after each release build, never a `vercel.json` (read before the build: plan D1). Routes: `/d/<code>`
  → `${DROP_API_ORIGIN}/v1/share/$1` (first, final; the contract's code shape); one header route per page for `/x`,
  `/x/`, `/x/index.html` with that page's CSP; `/_next/static/` (immutable); a default route (a negative lookahead over
  the pages) whose CSP carries the 404 page's hashes; the filesystem; the 404 page with status 404. The CSP and the three
  other headers are read from the nginx template's server block (one policy). Refusals: the four origins
  (`checkEnv`), a mock build, an inline style, no Home or 404 scripts, an API base other than `DROP_API_ORIGIN`.
- **The shared checks** (`deploy/nginx/render.mjs`, `scripts/api-mode.mjs`): no image wildcard right over a public
  suffix (a curated list: Ethiopia's second levels, Render, Vercel, the usual platforms; F12f SEC-N1); the release check
  refuses any API base on this machine (F12e SEC1-N1). nginx's output for valid input is unchanged.
- **The build:** `build:vercel` = `build:release` → `api-mode check --expect live --release` → the render. Root
  `vercel.json`: no framework, the install and build commands, no output directory (a deploy that ignored the Build
  Output is expected to fail: the repo root has no `public/`, and Vercel's static build prefers `.vercel/output`; part of
  D1's Gap, so the README's check also asks for `/package.json` to be 404). `.gitignore`: `.vercel`.
- **README** (`deploy/vercel/README.md`): the project settings, the env vars (staging placeholders), what drop-backend
  needs back, the post-deploy check, the local dry run.
- **Proof:** unit tests (`scripts/vercel-config.test.mjs`), the live project serving every route under the generated
  routes (`e2e/live-build.spec.ts`), and a local `pnpm build:vercel` dry run with staging's placeholders.
- **Risk:** security (the CSP per page, the share proxy, the public-suffix list); Vercel's routing read from its docs,
  not run (a Gap until the owner deploys; the README's check). Nothing deployed.

## Tests proven
| test | what was broken | result |
|---|---|---|
| `nginx-conf.test.mjs` "DROP_IMAGE_ORIGINS = https://*.com.et / *.onrender.com / *.vercel.app / *.s3.amazonaws.com / *.ONRENDER.COM is refused" | before the public-suffix check | red, 5 |
| `api-mode.test.mjs` "a release check fails on any base on this machine: …" (4 bases) | before the loopback check (the literal only) | red, 4 |
| `vercel-config.test.mjs` (the whole file) | before the generator existed | red (no module) |
| "… carries the drop page's hash and no other page's" | every page given Home's hashes | red, 3 |
| "… carries the 404 page's hash only" | the default and asset routes without the 404 hashes | red, 4 |
| "… matches exactly one header route" | the default route as `^.*$` (overlapping) | red, 8 |
| "a build whose API base isn't DROP_API_ORIGIN" | the base check removed | red |
| "a mock build", "a page with an inline style", "an export without the 404 page's scripts" | each check removed | red, each |
| "… isn't a code: never sent to the API" | the share rewrite as `^/d/(.+)$` | red, 4 |
| `e2e/live-build.spec.ts` "/drops boots with no CSP violation (Vercel)" | each page given the 404 page's hashes | red (the page's inline scripts blocked) |
| `e2e/live-build.spec.ts` "the check catches a violation…" (Vercel) | (a negative control: Home's hashes taken away) | the violation reported |
| `vercel-config.test.mjs` "the template's headers: a commented-out line…, a variable with no value…" (Q1) | before the fix | red |
| "after the filesystem, a miss is the 404 page…" (no-cache, its hashes; Q3) | before the fix | red |
| "replaces a Build Output it wrote before; refuses a folder holding anything else" (Q4) | before the fix | red |
| `nginx-conf.test.mjs` the image stores (SEC1) and "an image wildcard right over %s" (Q6) | before the fix; a `Pages.Dev` entry | red, 9; red |
| "… matches exactly one header route" for `/a\nb`, `/_next/static/a\nb` (SEC2) | before the fix (`.*`) | red, 4 |
| "only GET and HEAD go to the API" (SEC3) | before the fix | red |

## Self-review
- **Security:** no `'unsafe-inline'`/`'unsafe-eval'`; each page only its own hashes; every path one header route; the
  share rewrite limited to the contract's code shape (no encoded slash or traversal reaches the API) and final (no page
  CSP lands on the API's page); a mock build and a local API base refused; the origins have no default.
- **Static export:** unchanged (no `next.config` change: Vercel's routing is outside Next.js, CLAUDE.md rule 1).
- **Money, live, clock, copy, privacy:** untouched (no app code).
- **New values:** `DROP_API_ORIGIN` feeds `connect-src` and the share rewrite; checked against the build's API base.
- **Docs:** the plan's Files and AC→tests match; the spec's scope 1 reworded (plan D1) and owns extended (D9).

## Automated gate (lean)
| check | result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` + `pnpm size` | PASS: the largest route 284.67 kB (unchanged: no app code) |
| `playwright test --project=live` | PASS, 100 (67 before + the 33 Vercel checks) |
| `pnpm build:vercel` dry run (staging's placeholders) | PASS: the release check quiet on the https base, 34 pages, 39 routes |

## Review findings
Panel: security, quality, spec: all PASS, no BLOCKER or MAJOR. The MINOR fixes are in 7f2036b8, each proven red then
green (Tests proven, below), not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MINOR | the template parse read commented-out headers, dropped a fifth server header, and let an unknown `${…}` through as "undefined" | fixed: directives only, every server header sent, an unknown variable refused; a full header-parity test with nginx's server block (red: the commented line, the unknown variable) |
| Q3 | quality | MINOR | a missing chunk's 404 kept the assets' year-long cache | fixed: the 404 route carries the 404 page's headers with `no-cache` (red before); plan D3 says it is the one header two routes set, failing closed |
| Q4 | quality | MINOR | `writeOutput` kept anything else in the folder (a `vercel build`'s functions, an old config through a failed copy) | fixed: refuses a folder holding anything but its own; config.json removed first, written last (red before) |
| Q6, SEC1 | quality, security | MINOR | the public-suffix list was untested per entry and missed the likely image stores (regional S3, Vercel Blob, Supabase, R2, Spaces, Bunny, GCS, imgix) | fixed: those added, every `*.amazonaws.com` name refused, each entry tested and its form checked (red: the stores; a `Pages.Dev` entry) |
| Q7 | quality | MINOR | the loopback hosts written twice; stale CLI wording | fixed: the pattern from `THIS_MACHINE`; the wording (the four loopback tests the check) |
| SEC2 | security | MINOR | a path with a decoded newline matched no header route (`.` stops at it) | fixed: `[\s\S]` in the default and assets' routes, `^/` for the 404 (red before) |
| SEC3 | security | MINOR | the share route proxied every method; the query and Vercel's addresses reach the API | fixed: GET and HEAD only (red before); the README tells drop-backend about the query and the shared-address limits |
| Q5, S3 | quality, spec | MINOR | nothing checks `/drop?code=` (no slash) or that a deploy ignoring the Build Output doesn't serve the repo | fixed (README): both in the post-deploy check; the report's fail-closed claim restated as part of D1's Gap |
| Q8 | quality | MINOR | the CLI's page count, a test title's promise, stale e2e comments | fixed: the count from the pages, the 404 asserted on non-codes, the comments |
| S1, S2, S4 | spec | MINOR | the spec's title/scope 3/AC 1 said `vercel.json`; plan D4 described another regex; share answers' headers unexplained | fixed (spec, plan D4) |
| S5 | spec | MINOR | the backlog rows this task closes not named | fixed (Follow-ups, below) |
| Q2 | quality | MINOR | the model matches routes case-sensitively; Vercel may not | Gap: security's Perl check shows exclusivity holds case-insensitively too; a mixed-case miss can only draw the 404 page under a page's CSP (blank, failing closed); `caseSensitive` isn't added (unverified in Build Output) |
| SEC4 | security | MINOR | the release check's loopback pattern misses 127/8, 0.0.0.0, other spellings, a base not ending in `/v1` | follow-up (nginx's predeploy only: `build:vercel` refuses `http:` before the build and ties the base to `DROP_API_ORIGIN`) |

## Gaps
- **Vercel runs none of this here** (D1): that a Git build's `.vercel/output` is deployed as written, the routes'
  header precedence, case-sensitivity, `/drop` without its slash, and the 404 route are read from Vercel's docs and its
  framework adapters' practice. The README's post-deploy check names each thing to look at; until the owner deploys,
  the unit tests and the live project prove the config against the build, not against Vercel.

## Final verify (HEAD 5878a775 + docs; main 34f8dbe1 already in, under the lock; 17 GB free)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0), no flaky test; kept awake with `caffeinate -i` on battery |
| `pnpm check` | turbo, root 385 (the Vercel, nginx and api-mode tests among them), i18n, generated types, format, static export |
| size-limit | PASS: every route under 290 kB; the largest 284.67 kB gzipped (unchanged: no app code) |
| Playwright | live 100 (67 + the 33 Vercel checks), static 967, dev 2 |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: the Build Output config from a release build carries each page's own hashes; a test fails on a wrong or missing hash; the mock-build and origin refusals each proven | MET | `vercel-config.test.mjs` (each page's hashes on `/x`, `/x/`, `/x/index.html`; the 404's for the rest; header parity with nginx; one header route per path; the share route; every refusal; the Build Output), `nginx-conf.test.mjs`, `api-mode.test.mjs`; each red under its break (Tests proven); a real `pnpm build:vercel` dry run (34 pages, 39 routes) |
| 2: a local check serves `out/` with the generated headers: every route, no CSP violation | MET | `e2e/live-build.spec.ts` "live build under the Vercel config (F56)": every route, the not-found page, a negative control; red with the wrong hashes. That Vercel applies the routes as read is the Gap above |
| 3: `pnpm verify` green; no BLOCKER or MAJOR; security, quality, spec | MET | the panel: all PASS, no BLOCKER or MAJOR; the final verify below |

## What changed
- `pnpm build:vercel` builds the release, checks it, and writes Vercel's Build Output: each page's own CSP (its inline
  scripts by hash) on every path that serves it, the nginx template's own security headers, caching as nginx does, the
  404 page, and `/d/<code>` to the API's share page (GET and HEAD only).
- A thin `vercel.json` holds the build settings; `deploy/vercel/README.md` tells the owner the project settings, the
  variables, what drop-backend needs back, and the checks to run after the first deploy.
- The shared checks are stricter for both hosts: no image wildcard over a public suffix (Render, Vercel, the usual
  image stores, every AWS name, Ethiopia's second levels), and no API base on this machine in a release.
- The live project proves every route of the build under the generated routes, as it does for nginx.

## Deviations from the design
None (no screen changed).

## Contract requests
None. For drop-backend (B28): `WEB_HOST`, `SHARE_HOST`, `CORS_ORIGINS` = the Vercel host; staging's image hosts; the
Render API serving `/v1/share/<code>` with the query passed on and Vercel's addresses (README).

## Follow-ups (for the backlog)
- security: the release check's loopback pattern from parsed hosts (127/8, 0.0.0.0, other spellings, any path), for
  nginx's predeploy (SEC4).
- After the owner's first deploy: run the README's check; if `/drop?code=…` without its slash is a 404, add a route.
- Backlog rows this closes (spec review S5): the F12-hardening row "`node scripts/api-mode.mjs check apps/miniapp
  --expect live` right before any deploy (`F01d`)" (`build:vercel` runs it with `--release`); in F12f's follow-ups'
  security clause, "image wildcards over two-label public suffixes (`*.com.et`)" and "predeploy `--release` on any
  loopback base" (as far as the literal `/v1` base goes; SEC4 above); "`--require` on https/wss only" stays open.
