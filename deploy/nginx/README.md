# The mini-app's nginx conf

`miniapp.conf.template` serves the static export (`apps/miniapp/out`, `pnpm build`) behind the TLS load balancer, with
a Content-Security-Policy and the usual security headers (F39; F36 SEC1). It is a template: render it for each
deployment, after each build, with `render.mjs`:

```bash
DROP_API_ORIGIN=https://api.drop.et \
DROP_WS_ORIGIN=wss://api.drop.et \
DROP_IMAGE_ORIGINS=https://img.drop.et \
DROP_FRAME_ANCESTORS="'none'" \
  node deploy/nginx/render.mjs apps/miniapp/out /etc/nginx/conf.d/miniapp.conf
```

It needs Node and `envsubst` (GNU gettext; `gettext-base` on Debian and Ubuntu). Then `nginx -t` and a reload.

## The four origins

None has a default: the render fails, and writes nothing, if one is unset or empty, or isn't a space-separated list of
origins (a `;`, a quote, a path or a bare `*` is refused). `https` and `wss` only; `http` and `ws` only for `localhost`
or `127.0.0.1` (a test run). Only the image hosts may use a wildcard, and only under a name of two labels
(`https://*.cdn.drop.et`, never `https://*.et`). The render also refuses a mock build (its worker, or the mock's code in
a chunk): build with `pnpm build`.

| variable | goes into | example | why it is allowed |
|---|---|---|---|
| `DROP_API_ORIGIN` | `connect-src` | `https://api.drop.et` | every REST call (`NEXT_PUBLIC_API_BASE_URL`'s origin) |
| `DROP_WS_ORIGIN` | `connect-src` | `wss://api.drop.et` | the live socket (`POST /live/ticket`'s URL) |
| `DROP_IMAGE_ORIGINS` | `img-src` | `https://img.drop.et` | the product photos (`Product.image*`); several are space-separated |
| `DROP_FRAME_ANCESTORS` | `frame-ancestors` | `'none'` | `'none'` if telebirr's WebView loads the page top level, else the origins that frame it |

The production and staging values are an ops and telebirr question (BACKLOG §2; drop-backend's `docs/telebirr.md` Q7).

## The headers

On every location (nginx drops inherited `add_header` where a location sets its own):

- `Content-Security-Policy`: `default-src 'self'`; `script-src 'self'` plus the page's own inline scripts as sha256
  hashes (the export inlines up to 9 Next.js scripts per page, new with every build: `render.mjs` reads them from
  `out/` into the conf's `map $uri` block, keyed by the file nginx serves), never `'unsafe-inline'` or
  `'unsafe-eval'`; `style-src 'self'` and `style-src-attr 'none'` (its own stylesheets only: no `<style>`, no
  `style` attribute in any page, F42; React's later style writes go through the CSSOM, which no CSP governs); `img-src 'self'` and the
  image origins; `font-src 'self'` (Inter is self-hosted); `connect-src 'self'` (the route payloads) with the API and
  the socket; `object-src`, `worker-src` and `frame-src 'none'` (no plugin, worker or frame); `base-uri 'none'`;
  `form-action 'none'` (every form is React's: a native post would put its fields in a URL); `frame-ancestors` as
  above.
- `X-Content-Type-Options: nosniff`.
- `Referrer-Policy: strict-origin-when-cross-origin`.
- `Permissions-Policy`: the accelerometer, camera, geolocation, gyroscope, magnetometer, microphone, payment and USB
  off (the app uses none; Web Share and the room's sound aren't gated).

HSTS and TLS are the load balancer's (TDD §8.2). `X-Frame-Options` isn't sent: it can't name an origin, and
`frame-ancestors` replaces it. nginx's slash redirect (`/drop?code=…` → `/drop/?code=…`) is relative
(`absolute_redirect off`), so it never names http or port 80.

## Tests

- `scripts/nginx-conf.test.mjs` (`pnpm test`): the variables, the headers on every location, the CSP's directives, the
  map's hashes.
- `e2e/live-build.spec.ts` (`pnpm verify`'s live project): the conf rendered for the fresh `out/`, every route loaded
  with its CSP, no violation.
