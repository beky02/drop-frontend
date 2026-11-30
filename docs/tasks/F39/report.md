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

## Tests proven
| test | what was broken |
|---|---|
| check-screen.spec "cut-off text: … an inline box" | the inline skip removed: red |
| check-screen.spec "labels: … a card link / a row button" | the centred test removed (every control a label): red |
| check-screen.spec "cut-off text" and "labels" (the red cases) | written red-first at the pause (7685568): a cut, an ellipsis, a clamp, a clip below; a button, a centred button, a button-like link, a nav link, a tab |
| live-build.spec "/ , /login/code, /story boot with no CSP violation" | each script's hash off by a space: all three red (`script-src-elem inline`) |
| live-build.spec "/login/code, /story … no CSP violation" | `style-src-attr 'none'`: both red (their grid's style attribute); /me, with none, green |
| nginx-conf.test "every location that sets headers sends all four" | Permissions-Policy dropped from `/_next/static/`: red |
| nginx-conf.test "%s unset, or empty, fails naming it" (4) and the deploy command | the unset check removed: 5 red |
| my-drops.spec "my-drops-finished" (en, am) with the new cut-off rule (review S5) | the old date (`min-w-0 truncate`, no wrap): red, `cut-off text: "Yesterday, 12:38 AM"` and `"ትላንት 12:38 ጥዋት"`; the fix green |
| check-screen.spec "labels: … two lines / three lines" (review Q1) | the limit at 1: "two lines" red; at 3: "three lines" red |
| check-screen.spec "labels: … an icon over its label" (review Q2) | a column flex read by `justify-content`: red |
| States.test "the board's Balance row" | written with the row: it reads `GET /wallet`'s figure once known, none until |
| live-build.spec "the check catches a violation" (review Q5) | kept in the spec: Home with its hashes taken away must report `script-src-elem inline` |
| nginx-conf.test SEC1, SEC4, Q9, Q10 cases | each written against the old code: the wildcard frame, the mock build, the `$` page name accepted; the bare ENOENT |

## Self-review
- Server is right, money, clock, idempotency: untouched (G4's Balance row is `GET /wallet`'s figure, formatted once).
- Static export: no Server Action, cookie, middleware, dynamic segment or next.config change; the CSP is nginx's.
- Privacy: no number shown anywhere new; the CSP's `form-action 'none'` keeps a native post's fields out of URLs.
- Copy: none added or changed (G4's Balance label is `common.balance`); `states.closedBody`'s stale line is a follow-up.
- New values: each page's hashes come from its own file in `out/`; nginx served exactly those (the real-nginx check).
- Async tests: the live CSP tests wait for the heading and network idle before reading the violations.
- Docs: the plan's Files, D1–D9 and the AC table match the code.

## Automated gate
| check | result |
|---|---|
| `pnpm check` | PASS (after the review fixes) |
| live project after the fixes | PASS 65 (the 31 boot tests, the CSP's script-src test, the negative control, the 404 page, 31 routes under the CSP) |
| full static run after the fixes | PASS 915 (every `checkScreen()` state under the two new rules, en and am) |
| real nginx 1.27 (Docker, by hand) | `nginx -t` passed; each page's own hashes; the relative 301 (Headers above) |
| **final `pnpm verify`** (main c3b371f merged, under the lock) | **PASS** at 418a058: check, build, size, live 65, static 915, dev 2; no flake |
| size-limit vs main (F30e's verify, same main) | every route +0.20–0.25 kB (the shared states on the board: G4's rows and circle, the skeleton card); largest `/drop/live` 283.97 → 284.22 kB, `/drop` 284.08, `/` 282.63; all under 290 |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | MET | `check-screen.spec.ts`: a cut-off label, an ellipsis, a clamp, a clip, a three-line button (exactly, "takes 3 lines"), a centred button, an icon over its label, a radio chip, a nav link and a tab fail; fitting text, two lines, scrollers, fixed and inline boxes, rows and cards pass (en, am); the final static run: 915 passed under the new rules |
| 2 | MET | `scripts/nginx-conf.test.mjs` (29); `e2e/live-build.spec.ts` (every route under the rendered CSP, no violation; a negative control); the Headers section above |
| 3 | MET | the screens below through `checkScreen()` en + am at 360 × 800; design-match's MAJORs fixed (G4) or settled (G5 not routed), not re-reviewed |
| 4 | PARTIAL | `pnpm verify` green; sizes +0.20–0.25 kB per route, not "unchanged or smaller" (under the 290 kB budget): for the PM |

## Screens
`e2e/screenshots/<name>-{en,am}.png`, 360 × 800, from the final verify:

| frame | state | screenshot | matches |
|---|---|---|---|
| States G1 card | Home loading, slow | `home-loading`, `home-slow` | the card (112 px well, two bars); Home keeps its slow line above (D8) |
| States G3 | offline | `home-offline`, `wallet-offline`, … | yes (design-match) |
| States G4 | payment failed | `topup-failed` | yes after D1: 56 px cross, start-aligned, Top-up and Balance rows; "Change amount" in link green (D6 follow-up) |
| States G5 | joining closed | — | not routed in V2 (D8) |
| States G6 | on a break, excluded | `limits-on-break`, `limits-excluded` | yes; the end box ringed (D4) |
| States G7 | unreachable | `claim-unreachable` | yes; not centred vertically (D5 follow-up) |
| generic error | read refused | `home-error` and the areas' `*-error` | yes (the G-states' layout, amber) |
| V2MyDropsFinished | finished | `my-drops-finished` | the cancelled card's date under its chip, whole |

## Deviations
- AC 4: sizes grew 0.20–0.25 kB per route (the shared states moved to the board), all under the 290 kB budget.
- G5 isn't on any routed screen (V1's Detail only); G2 isn't used (Home's V2 empty); Home's loading keeps its own
  composition and its slow line above the cards (D8).
- The script hashes are written into the rendered conf's `map $uri` block, not a separate include (D2).

## Headers (AC 2)
Every location sends the same four (`deploy/nginx/README.md` has the deploy):

| header | value | why |
|---|---|---|
| Content-Security-Policy | `default-src 'self'` | nothing from elsewhere unless named below |
| | `script-src 'self'` + the page's sha256 hashes | the export's chunks are same-origin; its up-to-9 inline Next.js scripts per page are allowed by their own hashes, from `out/` at deploy; no `'unsafe-inline'`/`'unsafe-eval'` |
| | `style-src-elem 'self'`, `style-src-attr 'unsafe-inline'`, `style-src 'self' 'unsafe-inline'` | the CSS file is ours; two pages carry one grid `style` attribute (SEC3's follow-up moves them to classes); the last is CSP 2's fallback |
| | `img-src 'self' ${DROP_IMAGE_ORIGINS}` | product photos from the image host (`Product.image*`) |
| | `font-src 'self'` | Inter is self-hosted |
| | `connect-src 'self' ${DROP_API_ORIGIN} ${DROP_WS_ORIGIN}` | the route payloads (`.txt`), the REST API, the live socket |
| | `object-src`, `worker-src`, `frame-src 'none'`; `base-uri 'none'`; `form-action 'none'` | no plugin, worker, frame or `<base>`; every form is React's |
| | `frame-ancestors ${DROP_FRAME_ANCESTORS}` | `'none'` if telebirr's WebView loads the page top level, else its origins (ops/telebirr, BACKLOG §2) |
| X-Content-Type-Options | `nosniff` | no type sniffing |
| Referrer-Policy | `strict-origin-when-cross-origin` | URLs (drop codes, `?next=`) never leave as referrers |
| Permissions-Policy | accelerometer, camera, geolocation, gyroscope, magnetometer, microphone, payment, usb `=()` | the app uses none |

HSTS and TLS stay at the load balancer (TDD §8.2); no `X-Frame-Options` (`frame-ancestors` replaces it). On a real
nginx 1.27 (Docker, the rendered conf, this build's `out/`): `nginx -t` passed; `/`, `/drop/`, `/drop/live/?code=…`,
`/me/wallet/` and the 404 page each got exactly their own map entry's hashes; chunks none and a year's cache;
`/drop?code=DR-7K2Q9` → `301 Location: /drop/?code=DR-7K2Q9` (relative, after `absolute_redirect off`).

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| D1 | design-match | MAJOR | G4 moved further from the board (88 px centred, `text-3` body, no Balance row) | fixed: its own 56 px red-tint circle with a cross, the block from the start, the body in `text-2`, the Balance row from `GET /wallet` (test: the row once known, none until) |
| D2 | design-match | MAJOR | no screenshot shows G5 | not a screen: the shared G5 is drawn only by V1's unrouted Detail (F04g removes it); V2 Detail says a closed drop in its bar. The plan's row and D8 corrected; the stale `states.closedBody` is a follow-up |
| Q1 | quality | MAJOR | the label self-test never proved the limit is two | fixed: exactly two lines (rows from several text nodes merged) pass, exactly three fail "takes 3 lines"; red with the limit at 1 or 3 |
| D3 | design-match | MINOR | D8 cited a DesignSystem2 skeleton that isn't drawn; Home's loading isn't G1's card | fixed: the kit's `Skeleton` card is G1's card (Home, Drops, Winners, You're in); Home keeps its slow line above (its review D3); D8 reworded |
| D4 | design-match | MINOR | G6's end box: no ring, 24 px gap | fixed: `ring-1 ring-line`, `mt-3` |
| D5 | design-match | MINOR | G7 on H6 not centred vertically | follow-up (the claim screen's wrapper) |
| D6 | design-match | MINOR | G4's and G7's text actions are link green, the board's indigo | follow-up (a kit Button tone; every sheet's secondary uses `text`) |
| Q2 | quality | MINOR | `centred()` missed column flex, grid and radio chips; inline links counted | fixed: the inline axis by direction, grid, `label:has(> input[type=radio])`, inline skipped; self-tests for each (red without the column axis) |
| Q3 | quality | MINOR | the row fixture didn't test the text-align path | fixed: a block row button too |
| Q4 | quality | MINOR | `escapes()` and absolute or transformed descendants, nested clips | follow-up (no screen trips it) |
| Q5 | quality | MINOR | the CSP test's red proof wasn't kept | fixed: Home with its hashes taken away must report `script-src-elem` |
| Q6 | quality | MINOR | the 404 page never loaded under the CSP | fixed: `/no-such-page/` boots with no violation |
| Q7 | quality | MINOR | the CSP loop dropped the protected redirect check; its comment overclaimed | fixed: the redirect check back, the comment says what loads |
| Q8 | quality | MINOR | `render()` ran while the file was collected | fixed: `beforeAll` |
| Q9 | quality | MINOR | `.replace` with a string reads `$&` | fixed: a function; a page name with `$`, a quote or a space refused (test) |
| Q10 | quality | MINOR | no envsubst: a bare ENOENT | fixed: the message names gettext (test) |
| Q11 | quality | MINOR | GenericError copies StateLayout's markup | follow-up (export a shared frame from `@drop/ui`) |
| SEC1 | security | MINOR | a wildcard over one label (`https://*.et`) was accepted, framing included | fixed: wildcards only in image hosts, under two labels; refused elsewhere (tests) |
| SEC2 | security | MINOR | `form-action 'self'` looser than needed | fixed: `'none'` |
| SEC3 | security | MINOR | `style-src-attr 'unsafe-inline'` for four grid `style` props | follow-up: classes in how-screen, otp-input and story-screen (outside owns), then `'none'` |
| SEC4 | security | MINOR | the render took a mock build | fixed: refused when `out/` has the worker or the mock's code (test); `worker-src`/`frame-src 'none'` added |
| S1 | spec | MINOR | `limits-loading-*` named but never taken | fixed: the row names Home's, Detail's and the room's loading |
| S2 | spec | MINOR | Design vs D8 on EmptyState | fixed (plan) |
| S3 | spec | MINOR | the headers only in the README | fixed: the Headers section above |
| S4 | spec | MINOR | no Self-review, no sizes | fixed: the Self-review above; sizes in the gate |
| S5 | spec | MINOR | the My drops fix had no red proof | fixed: Tests proven |
| S6 | spec | MINOR | F12b's syntax test names the renamed conf | follow-up: F12b runs `nginx -t` on `render.mjs`'s output |

Notes: no fix was re-reviewed (one pass). The live CSP test covers signed-out first loads only (security's note):
images, the socket and the sheets under the CSP wait for a backend; a `Report-Only` rollout first is the ops' call.

## Gaps
- `e2e/wallet.spec.ts` "transactions-open" fails between midnight and about 01:00 Addis: its fixture's bids #1–4 fall
  on both sides of midnight, so the fold is two rows (older than this task; seen at 00:16 and 00:28).
- The real origins aren't known (ops and telebirr, BACKLOG §2); the deploy fails until all four are set.
- No automated `nginx -t` here (F12b); checked once by hand on nginx 1.27.

## What changed
- `checkScreen()` fails a screen with cut-off text or a label past two lines, in en and am; My drops' finished card
  was the one screen it found.
- The nginx conf is a template rendered per deployment with a strict CSP (each page's inline scripts by hash) and the
  usual security headers; a live-build test loads every route under it.
- The shared G-states, the generic error and the kit's skeleton card match the States board.

## Follow-ups (for the backlog)
- `states.closedBody` still holds the line money-copy.md marks removed ("you can watch…"; its approved replacement is
  the States board's "This drop ended before you joined, so nothing was charged."); only V1's unrouted G5 reads it.
- SEC3: the four grid `style` props to classes (`how-screen.tsx`, `otp-input.tsx`, `story-screen.tsx`), then
  `style-src-attr 'none'` and a plain `style-src 'self'`.
- D5: G7 centred in H6's body; D6: an indigo text-button tone for G4's and G7's secondary actions.
- Q4: `escapes()` for absolute and transformed descendants, nested clips; Q11: GenericError on a shared state frame.
- F12b: `nginx -t` on `render.mjs`'s output, not on the template.
- `wallet.spec` "transactions-open": pin its fixture's bid times to one day.
- My drops' en copy "you made 1 bids", "Entry and 1 bids came back" (design-match's note: no singular).
