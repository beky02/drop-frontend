# The mini-app on Vercel (staging)

The owner's decision (1 Dec 2026): the mini-app's static export is deployed on Vercel, and drop-backend's B28 puts the
API and the live gateway on Render. This folder makes that deploy carry the same guarantees as the nginx kit
(`deploy/nginx/`): each page's Content-Security-Policy allows exactly its own inline scripts, the four origins are
required and checked, the security headers are on every response, a mock build never ships, and the release build
talks to an https API.

## How it works

Vercel reads `vercel.json` before it builds, so that file holds only the build settings (the repo root's: no framework,
`pnpm install --frozen-lockfile`, `pnpm run build:vercel`). Each page's script hashes change with every build, so they
can't live there. `pnpm build:vercel` writes Vercel's **Build Output** instead (`.vercel/output/`: the export under
`static/`, the routes in `config.json`), and Vercel deploys that as it is:

1. `pnpm build:release`: the live build, with `NEXT_PUBLIC_API_BASE_URL` required and https.
2. `node scripts/api-mode.mjs check apps/miniapp --expect live --release`: no MSW, no mock code, no live-room demo
   or sim, and no API base on this machine.
3. `node deploy/vercel/render-vercel.mjs apps/miniapp/out .vercel/output`: the routes, refusing (with nothing written)
   a missing or malformed origin, an image wildcard over a public suffix (`https://*.onrender.com`), a mock build, a
   page with an inline style, an export without Home's or the 404 page's scripts, and an API base that isn't
   `DROP_API_ORIGIN`.

The routes, in order: `/d/<code>` to the API's share page; one route per page (`/x`, `/x/` and `/x/index.html`) with its
own CSP; the hashed assets (`/_next/static/`, cached for a year); every other path (its CSP allows the 404 page's
scripts, since an unknown path is served that page); then the files; then the 404 page with status 404. The header
routes never overlap. The CSP and the three other headers are the nginx template's own, read from it, so both hosts
send one policy.

## The Vercel project (the owner's steps)

| setting | value |
|---|---|
| Git repository | this repo; Root Directory: the repo root (`./`) |
| Framework Preset | Other |
| Build, Install, Output | leave them unset: `vercel.json` sets the commands, and the build writes `.vercel/output` |
| Node.js version | 22.x (`package.json` `engines`: ≥ 22.18) |
| `ENABLE_EXPERIMENTAL_COREPACK` | `1` (Vercel then uses `package.json`'s `packageManager`, pnpm 12.21.0) |
| Project name | short: `<name>.vercel.app` becomes drop-backend's `WEB_HOST`, which goes into the code SMS |

The environment variables, for the Production environment (staging's values are placeholders until the owner's
Blueprint step names the Render hosts; Render adds a suffix when a name is taken):

| variable | staging (placeholder) | what it is |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `https://drop-staging-api.onrender.com/v1` | the API the app calls (https only) |
| `DROP_API_ORIGIN` | `https://drop-staging-api.onrender.com` | the API's origin: `connect-src`, and the share rewrite's target; must be `NEXT_PUBLIC_API_BASE_URL`'s |
| `DROP_WS_ORIGIN` | `wss://drop-staging-gateway.onrender.com` | the live gateway (`POST /live/ticket`'s URL): `connect-src` |
| `DROP_IMAGE_ORIGINS` | ask drop-backend (the product images' hosts) | `img-src`; several are space-separated; a wildcard only under your own name |
| `DROP_FRAME_ANCESTORS` | `'none'` | `'none'` unless telebirr's WebView frames the page, then its exact origins |

None has a default: an unset one fails the build. `https`/`wss` only (plain `http`/`ws` only to this machine, for tests).

## What drop-backend needs back

- `WEB_HOST` and `SHARE_HOST`: the Vercel host (`<name>.vercel.app`, or a custom domain later). Share links
  (`https://<SHARE_HOST>/d/<code>`) are served here and sent on to the API's `/v1/share/<code>`, which answers a
  link-preview crawler with its page and everyone else with a redirect to `https://<WEB_HOST>/drop?code=<code>`.
- `CORS_ORIGINS`: `https://<name>.vercel.app` exactly (no patterns). Preview deployments have other hosts, so they can't
  call the API unless their host is added; staging uses the production alias. Set the variables for Production only: a
  preview build then fails for lack of them (on purpose), and keep Vercel's Deployment Protection on for previews.
- Share links reach `/v1/share/<code>` from Vercel's servers: the query string is passed on (the contract's share host
  drops it), only GET and HEAD go (any other method gets the 404 page here), and every visitor arrives from Vercel's
  addresses, so a per-address limit or the crawler cap is one bucket on staging unless the API reads Vercel's
  `X-Forwarded-For`. The contract says the production API host doesn't route `/v1/share/`; staging's Render API must.
- `MEDIA_HOST` is drop-backend's own image host (not Vercel).

## After the first deploy: check it (Vercel's routes are read from its docs, not run here)

```bash
curl -sI https://<host>/ | grep -i -E 'content-security-policy|x-content-type|referrer-policy|permissions-policy|cache-control'
curl -sI https://<host>/drop/ | grep -i content-security-policy
curl -sI 'https://<host>/drop?code=DR-7K2Q9' | grep -i -E '^HTTP|content-security-policy'
curl -sI https://<host>/no-such-page/ | head -1
curl -sI https://<host>/package.json | head -1
curl -sI https://<host>/d/DR-7K2Q9 | head -3
```

- `/` and `/drop/` each send a CSP with `'sha256-…'` sources (different ones), `nosniff`, the referrer and permissions
  policies, and `Cache-Control: no-cache`.
- `/drop?code=…` (no slash: where a share link's redirect lands) answers 200 with the drop page's CSP, as `/drop/`
  does. If it answers 404, Vercel doesn't serve a folder's page without its slash: tell the frontend (a route is needed).
- An unknown path answers 404 with a CSP too, and draws the app's not-found page.
- `/package.json` answers 404: the deploy serves the export, never the repo (else Vercel ignored the Build Output).
- `/d/<code>` answers what the API's share page answers (a 302 to `/drop?code=…` for a browser).
- In a browser, open the app and a drop: the console shows no "Content Security Policy" error.

If a page comes back **without** the CSP, Vercel didn't use the Build Output: don't share the link; tell the frontend.

## Before pushing: the same build on this machine

```bash
NEXT_PUBLIC_API_BASE_URL=https://drop-staging-api.onrender.com/v1 \
DROP_API_ORIGIN=https://drop-staging-api.onrender.com \
DROP_WS_ORIGIN=wss://drop-staging-gateway.onrender.com \
DROP_IMAGE_ORIGINS=https://img.drop.et \
DROP_FRAME_ANCESTORS="'none'" \
  pnpm build:vercel
```

It writes `.vercel/output/` (git-ignored); `config.json` there is what Vercel will route by.

## Tests

- `scripts/vercel-config.test.mjs` (`pnpm test`): each page's hashes on every path that serves it, the 404 page's for
  every other, one header route per path, the headers and caching, the share rewrite, every refusal, the Build Output.
- `e2e/live-build.spec.ts` (`pnpm verify`'s live project): every route of the fresh live build served with the headers
  its request path gets from the generated routes, with no CSP violation, the not-found page too, and a negative
  control.
- The shared checks: `scripts/nginx-conf.test.mjs` (the origins, the public-suffix wildcards), `scripts/api-mode.test.mjs`
  (the release check).
