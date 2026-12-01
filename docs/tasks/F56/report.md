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
