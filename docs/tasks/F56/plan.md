# F56 plan: the mini-app's staging deploy on Vercel

auto-approved (chain + lane mode, lane A; the PM, 1 Dec 2026: "Run `/task F56 auto` on `task/F56-vercel-deploy`, from
local main"; the owner: "the web deployement will be handled on vercel"). Branch `task/F56-vercel-deploy` from local main
34f8dbe1. Nothing is deployed here: the owner deploys.

## Understanding
The mini-app's static export goes on Vercel for the hosted staging (drop-backend's B28 puts the API and the live gateway
on Render). The deploy must give the same guarantees as the nginx kit: each page's CSP allows exactly its own inline
scripts by hash, the four origins are required and checked, the security headers are on every response, a mock build
never ships, and the release build talks to an https API. Share links `/d/<code>` reach the API's share page. Every
host is a variable, since the staging hosts are placeholders until the owner's Blueprint step.

## Doc conflicts and decisions
- **D1 Build Output API, not a generated `vercel.json` (the lead's risk 1):** Vercel's `vercel.json` holds the build
  settings, so it is read before the build runs; a file the build writes can't carry this build's hashes. Vercel's
  Build Output API is "the output of their build command" (vercel.com/docs/build-output-api): the build writes
  `.vercel/output/static/` (the export) and `.vercel/output/config.json` (ordered `routes`: headers, the share rewrite,
  the 404). The committed root `vercel.json` stays thin: `framework: null`, the install and build commands. Vercel's docs
  don't state outright that a Git build's `.vercel/output` is used (framework adapters rely on it), so the README's first
  deploy step checks the headers on the host (a Gap until the owner deploys). The spec's scope 1 is reworded.
- **D2 Headers by request path, each page's routes exclusive:** Vercel matches routes on the request path (no query),
  nginx on the file it serves. Each page gets one route matching `/x`, `/x/` and `/x/index.html` (and `/`, `/index.html`
  for Home) with its whole header set and `continue: true`; every other path gets one default route built as a negative
  lookahead over the pages, so no header key depends on precedence between matching routes (the docs don't define it).
- **D3 The 404:** an unknown path is served `/404.html` (after the filesystem misses) under the default route, so the
  default CSP carries `404.html`'s own hashes (nginx's `error_page` keys it by `/404.html`). The 404 route also carries
  the 404 page's headers with `no-cache` (quality review Q3: a missing chunk's 404 is never cached for a year). That is
  the one header two routes set (a miss under a page's or the assets' path): if Vercel keeps the earlier route's, that
  404 page draws under the page's CSP and stays blank, failing closed; the README's post-deploy check looks. A non-page file (a chunk, a
  payload) with those hashes allows nothing more: hashes only admit those exact inline scripts in an HTML document.
- **D4 Share links:** `^/d/((?:[Dd][Rr]-?)?[A-Za-z0-9]{5})/?$` (the contract's share-host code shape: `DR-`, `DR` or
  nothing, then 5 letters or digits) → `${DROP_API_ORIGIN}/v1/share/$1`, first in the routes, so it is final: the share
  answers carry the API's own headers (its HTML answers send a CSP that allows nothing), never a page's (spec review
  S4). No encoded slash or traversal reaches the API; any other `/d/…` is the 404 page.
- **D5 Shared checks (the lead):** the image wildcard refusal over public suffixes (F12f SEC-N1: `*.onrender.com`,
  `*.vercel.app`, `*.com.et`…, a curated list) goes into render.mjs's shared `VARIABLES`: it tightens the nginx kit's
  input only; its output for valid input is unchanged. The release check (`api-mode.mjs check --release`) refuses any
  loopback API base, not only the literal local one (F12e SEC1-N1's first half). `--require`'s https/wss half stays out
  (nginx-syntax, not on this path).
- **D6 The API base and `DROP_API_ORIGIN` agree:** the generator refuses a build whose `NEXT_PUBLIC_API_BASE_URL` origin
  isn't `DROP_API_ORIGIN` (the CSP would block every call).
- **D7 Cache-Control (nginx parity):** `/_next/static/*` immutable for a year; pages `no-cache`.
- **D8 AC 2's proof:** `e2e/live-build.spec.ts` gets a block serving every route of the fresh live build with the headers
  the generated config gives its request path (`headersFor`, the generator's own route evaluator), plus the 404 and a
  negative control. It proves the hashes and the CSP against the build; it can't prove Vercel applies the routes as
  read (D1's Gap): the README's post-deploy check covers that.
- **D9 Owns (the lead):** `scripts/api-mode.test.mjs`, `scripts/nginx-conf.test.mjs`, `e2e/live-build.spec.ts`,
  `.gitignore` added to the spec's owns.
- **Owner's (README, not blocking):** the Vercel project name (short: `WEB_HOST` goes into the code SMS); staging's
  `frame-ancestors` (`'none'` unless telebirr frames it); preview deployments (not in drop-backend's CORS). For
  drop-backend: staging's image hosts; `WEB_HOST`, `SHARE_HOST`, `CORS_ORIGINS` = the Vercel host.

## Design
- `deploy/vercel/render-vercel.mjs`:
  - `vercelConfig({ outDir, env })`: the shared checks (`checkEnv`, the mock-build and inline-style refusals, Home's
    hashes), the API base check (D6), then `{ version: 3, routes }`: the share rewrite; one route per page (its CSP with
    its hashes, the three headers, `Cache-Control: no-cache`); `/_next/static/` (immutable) and the default route (404's
    hashes); `{ handle: "filesystem" }`; the miss → `/404.html` with status 404.
  - `headersFor(config, pathname)`: the routes' headers for a path, in order, `continue` honoured, up to the filesystem
    (what the tests and the e2e read).
  - `writeOutput({ outDir, dest, env })` and the CLI: `node deploy/vercel/render-vercel.mjs apps/miniapp/out .vercel/output`.
- `package.json` `build:vercel`: `pnpm build:release`, then `api-mode.mjs check apps/miniapp --expect live --release`,
  then the render. Root `vercel.json`: `framework: null`, `installCommand: pnpm install --frozen-lockfile`,
  `buildCommand: pnpm build:vercel`.
- No app code, no copy, no API change.

## Screens and states
None (no screen changes; `touches_ui: false`).

## Files
- `deploy/vercel/render-vercel.mjs` (new), `deploy/vercel/README.md` (new).
- `deploy/nginx/render.mjs`: the public-suffix wildcard refusal in the shared origin check (D5).
- `scripts/api-mode.mjs`: the release check's loopback base (D5).
- `scripts/vercel-config.test.mjs` (new); `scripts/nginx-conf.test.mjs`, `scripts/api-mode.test.mjs`: the new refusals.
- `e2e/live-build.spec.ts`: the Vercel block (D8).
- `package.json` (`build:vercel`), `vercel.json` (thin), `.gitignore` (`.vercel`).

## Acceptance criteria → tests
| AC | test | proof |
|---|---|---|
| 1 | `vercel-config.test.mjs`: each page's CSP carries its own scripts' hashes on `/x`, `/x/`, `/x/index.html`; an unknown path gets 404.html's; none has `'unsafe-inline'`; the headers on every path | red with a page's hashes from another page, and with the 404 hashes left out |
| 1 | `vercel-config.test.mjs`: the refusals: a missing origin, a mock build, an inline style, a wildcard over a public suffix, an API base on another origin | each red without its check |
| 1 | `vercel-config.test.mjs`: the share rewrite first and final, only the contract's code shape | red with the rewrite as `^/d/(.+)$` |
| 1 | `nginx-conf.test.mjs`: `*.onrender.com`, `*.com.et` refused; `*.cdn.drop.et` kept | red before D5 |
| 1 | `api-mode.test.mjs`: `--release` refuses a `http://127.0.0.1:8000/v1` base | red before D5 |
| 2 | `e2e/live-build.spec.ts` "live build under the Vercel config (F56)": every route with no CSP violation; the 404; a negative control | the control's violation; in the live project of `pnpm verify` |
| 3 | the lean gate, the panel (security, quality, spec), the final `pnpm verify` | — |

## Risks
- Security: a CSP too loose (a hash for the wrong page, a wildcard over a public suffix) or too tight (a blank app): the
  per-page tests, the e2e under the config, the README's post-deploy check.
- Vercel semantics read from docs, not run (D1, D2): exclusive routes; the post-deploy check names what to look at.
- The share proxy: limited code characters; first and final, so no page CSP lands on it.

## Out of scope
Deploying; the production telebirr framing values; the nginx kit's output; the legal pages; speed work; `--require`'s
https/wss half; preview deployments' CORS.

## Sub-tasks
None (the lead: if AC 2 runs long, F56b takes the served check; not needed so far).
