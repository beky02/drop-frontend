# F39 report: release gaps (cut-off text, security headers, the States board)

## Review brief
- **checkScreen (`e2e/check-screen.ts`, `.spec.ts`):** `cutoff`: a text node's boxes past an ancestor that clips
  (overflow hidden/clip, ellipsis, line clamp), skipping inline boxes, scrollers and fixed boxes; `labelLines`: a tab,
  a nav link or a centred control (button, radio, menu item, option, link) whose text takes over two rows; rows and
  cards that are buttons aren't labels (plan D9). Self-tests red and green, en and am. One screen fixed: My drops'
  finished card (`my-drops-screen.tsx`: the date goes under a long chip instead of being cut).
- **nginx (`deploy/nginx/`):** `miniapp.conf.template` + `render.mjs` (the four origins, no defaults, validated; the
  real `envsubst` on exactly those; each page's inline scripts as sha256 sources in a `map $uri`), `README.md`. CSP,
  nosniff, Referrer-Policy, Permissions-Policy on every location; `absolute_redirect off` (found on a real nginx).
  Tests: `scripts/nginx-conf.test.mjs`; `e2e/live-build.spec.ts` loads every route of the fresh live build under the
  rendered CSP (outside owns, plan Files).
- **States (`packages/ui/src/states/States.tsx`, `components/generic-error.tsx`):** the board's look (plan D8).
- **Decisions:** the PM's CSP answers (plan header); D2 hashes in the rendered conf, not a separate include; D3 styles.
- **Risk:** a CSP too tight is a blank app in production (the live-build test); a variable smuggling a directive.
- **Not done:** the real origins (ops and telebirr, BACKLOG §2); an automated `nginx -t` (F12b).
