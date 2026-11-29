# F39 plan: release gaps (cut-off text, security headers, the States board)

auto-approved (chain + lane mode, lane B). The PM's answers: the four CSP questions (29 Nov 2026: `envsubst` with
`${DROP_API_ORIGIN}`, `${DROP_WS_ORIGIN}`, `${DROP_IMAGE_ORIGINS}`, `${DROP_FRAME_ANCESTORS}`, none with a default; the
per-page script hashes from `out/`; the extra owns), and "resume F39" (30 Nov 2026: stay out of lane A's F41, the
rooms' links, `lib/links.ts` and the resend calls). Paused for F40 and F30e at 7685568; resumed on main c3b371f.

## Understanding
F36's acceptance pass left three boxes unproved, and the mini-app can't be released without them. First,
`checkScreen()` learns two more rules: no visible text is cut off, and no button, tab or nav label wraps past two
lines, in en and am at 360 × 800. Every screen it flags is fixed with layout only. Second, the static site's nginx conf
sends a CSP that allows only what the app loads, plus the usual security headers, rendered per deployment from four
variables, with each page's inline Next.js scripts allowed by their own sha256 hashes. Third, the shared error, empty,
offline and loading states match the States board.

## Doc conflicts and decisions
- **D1 Framing (spec vs TDD):** the spec says `frame-ancestors` "as TDD §8 says"; TDD §8.2 only says "CSP". The PM:
  `${DROP_FRAME_ANCESTORS}`, documented example `'none'`; the real value is an ops and telebirr question (BACKLOG §2,
  drop-backend's `docs/telebirr.md` Q7). No `X-Frame-Options`: it can't name an origin, and `frame-ancestors`
  replaces it.
- **D2 Inline scripts:** every exported page carries up to 9 inline Next.js scripts that change with each build. The
  PM chose per-page sha256 hashes generated from `out/` at deploy, keyed by the file nginx serves (`$uri` after
  `try_files`). They are written into the rendered conf's `map $uri` block rather than a separate include file: one
  file to deploy, no include path to get wrong. No `'unsafe-inline'` and no `'strict-dynamic'` for scripts: the
  chunks Next adds at runtime are same-origin (`'self'`).
- **D3 Styles:** the export has no `<style>` element; two pages carry one `style` attribute (the code boxes' and the
  story's grid columns), and React sets the rest through the CSSOM. So `style-src-elem 'self'` and `style-src-attr
  'unsafe-inline'`; `style-src 'self' 'unsafe-inline'` is only the fallback for a WebView without CSP 3.
- **D4 Rendering:** `deploy/nginx/render.mjs` checks the four variables (set, not empty, origins only: a value that
  could break the header fails), runs the real `envsubst` with exactly those four names (nginx's own `$uri` and
  friends stay), and fills the map from `out/`. The conf becomes `miniapp.conf.template` (it isn't valid nginx until
  rendered).
- **D5 Proof that every inline script is allowed:** the live project (`e2e/live-build.spec.ts`, after `pnpm build`)
  renders the conf for the fresh `out/`, then loads every route with the rendered CSP on its document and asserts the
  browser reports no violation. A unit test checks the template, the variables and the map.
- **D6 The non-breaking hyphen** in `states.offBody` (BACKLOG, F08a D5) is already there (F24a: U+2011 in en and
  am): nothing to change.
- **D7 HSTS** stays at the load balancer (TDD §8.2; the conf's own comment).
- **D8 What "the States board" covers (F36 D2):** the shared G-states (`States.tsx`) and the generic error take the
  board's look: the 88 px icon circle on line-soft (the tones as drawn), the 22/30 title, the body in `text-2`, 12 px
  between them and 20 px to the buttons, Offline's dark retry, G1's card (a 112 px photo well, two bars), G4's own
  56 px start-aligned block. The kit's `EmptyState` keeps DesignSystem2's list empty (72 px, H3). Home's loading keeps
  its own composition (two kit `Skeleton` cards): G1's whole-screen skeleton draws V1's header tiles, which V2 Home
  doesn't have.
  No screen shows the shared G2 now (Home has V2's own empty block), nor G5 (V2 Detail's bar says a closed drop; the
  shared G5 is drawn only by V1's unrouted Detail). After design-match (F39 review D3) the kit's `Skeleton` card is G1's
  card too: G1 is the only skeleton a board draws (DesignSystem2 draws none); Home keeps its slow line above the cards,
  where it is seen (Home's review D3), not under them as G1 draws it.
- **D9 The label rule (found running it):** a full-width row or card that is a button (H2's folded rows, Help's chat
  card) holds content, not a label; the rule counts tabs, nav links, and controls whose content is centred (the kit's
  `Button`, chips). An inline box can't clip (`overflow` doesn't apply), so the cut-off rule skips it (the bid log's
  "Verified · number hidden" fits).

## Design
- **checkScreen (`e2e/check-screen.ts`):** `cutoff`: a text node's laid-out boxes past the inner box of an ancestor
  that clips (`overflow` hidden or clip; an ellipsis is such a clip), unless a scroller or a fixed box sits between
  them; `labelLines`: a button, tab, radio, menu item, option, nav link or button-like link whose visible text takes
  more than two rows. Self-tests in `e2e/check-screen.spec.ts` (red and green, en and am).
- **nginx (`deploy/nginx/`):** `miniapp.conf.template` (server + `map $uri $drop_script_hashes`), `render.mjs`
  (CLI and pure helpers), `README.md` (the variables, examples, how to deploy). Headers on every location (nginx drops
  inherited `add_header` where a location sets its own): `Content-Security-Policy`, `X-Content-Type-Options`,
  `Referrer-Policy`, `Permissions-Policy`.
  - CSP: `default-src 'self'; script-src 'self' <page hashes>; style-src 'self' 'unsafe-inline'; style-src-elem
    'self'; style-src-attr 'unsafe-inline'; img-src 'self' ${DROP_IMAGE_ORIGINS}; font-src 'self'; connect-src 'self'
    ${DROP_API_ORIGIN} ${DROP_WS_ORIGIN}; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors
    ${DROP_FRAME_ANCESTORS}`.
  - Permissions-Policy: `accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(),
    payment=(), usb=()` (the app uses none of them; Web Share and Web Audio aren't gated).
- **States (`packages/ui/src/states/States.tsx`, `apps/miniapp/src/components/generic-error.tsx`):** the board's
  88 px icon circle (line-soft, text-3; the tones as drawn), 22/30 title, body in `text-2`, the board's spacing,
  Offline's dark retry, G4's own 56 px block with the Balance row, the loading card (also the kit's `Skeleton` card);
  the kit's `EmptyState` keeps DesignSystem2's look (D8).

## Screens and states
The states are reached by their areas' specs, each through `checkScreen()` in en and am at 360 × 800 (no new spec).
| frame | route or sheet | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| States G1 (its card) | Home, Detail, the room | loading, slow | held reads | `home-loading-*`, `home-slow-*`, `detail-loading-*`, `live-loading-*` |
| States G3 | Home, every list | offline | `*:NETWORK` | `home-offline-{en,am}`, `wallet-offline-*` |
| States G4 | top-up sheet | payment failed | `topup.ts` `failed` | `topup-failed-{en,am}` |
| States G5 | (none) | joining closed | not routed in V2: only V1 Detail (`detail-screen.tsx`, unrouted, F04g) draws it; V2 Detail says it in its bar (`join-closed-{en,am}`) | — |
| States G6 | My limits | on a break, excluded | `settings.ts` | `limits-on-break-{en,am}`, `limits-excluded-{en,am}` |
| States G7 | H6 | unreachable | `claim.ts` | `claim-unreachable-{en,am}` |
| (generic error, the G-states' layout) | any read refused | error | `*:FORBIDDEN` | `home-error-{en,am}` and the areas' `*-error-*` |
Every other `checkScreen()` state runs the two new rules.

## Files
- `e2e/check-screen.ts`, `e2e/check-screen.spec.ts`: the two rules and their self-tests.
- `deploy/nginx/miniapp.conf` → `deploy/nginx/miniapp.conf.template`; `deploy/nginx/render.mjs`; `deploy/nginx/README.md`.
- `scripts/nginx-conf.test.mjs`: the template, the variables, the map (root vitest runs `scripts/**`).
- `packages/ui/src/states/States.tsx`, `apps/miniapp/src/components/generic-error.tsx`; the kit's empty state if the
  board needs it.
- `packages/ui/src/kit/skeleton/Skeleton.tsx` (the kit's loading piece: G1's card, review D3);
  `apps/miniapp/src/features/topup/topup-sheet.tsx` (G4's state call: the server's balance for its Balance row, D1).
- The screens the new rules flag, their layout only: `apps/miniapp/src/features/my-drops/my-drops-screen.tsx` (a
  finished card's date was cut off beside a long chip: it now goes under the chip, whole).
- **Outside the spec's `owns`:** `e2e/live-build.spec.ts` (D5: the live project only runs that file); the PM's extra
  owns (`packages/ui/src/states/**`, `deploy/nginx/**`, `scripts/nginx-*.test.mjs`).

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `e2e/check-screen.spec.ts`: a cut-off label, an ellipsis and a three-line button fail, fitting ones pass (en, am); every `checkScreen()` state passes in the full static run |
| 2 | `scripts/nginx-conf.test.mjs` (every header on every location, the CSP's directives, the variables refused when unset or unsafe, nginx's own variables kept, the map's hashes); `e2e/live-build.spec.ts` "every route under the deploy's CSP"; the headers and why each origin is allowed in report.md |
| 3 | the areas' state screenshots above, en + am at 360 × 800 through `checkScreen()`; design-match |
| 4 | the final `pnpm verify`; size-limit figures |

## Risks
- **Security:** a CSP too loose (covered by D2, D3 and the unit test) or too tight (a blank page in production:
  covered by the live-build browser test over every route). A variable that smuggles a directive (`;`) or a quote is
  refused by `render.mjs`.
- **Accessibility and i18n:** the cut-off rule may flag Amharic labels; fixes are layout only, copy questions go to
  the PM.
- **Lane A (F41):** no edits to the rooms' links, `lib/links.ts` or the resend calls; screen fixes stay in their
  layout.
- **Budget:** no app code grows beyond the state components; sizes checked.

## Out of scope
The `?id=` fallback's removal and the busy-retry helper (F41); new copy; the admin app; an automated `nginx -t` (F12b's
spec has it; checked here once by hand if an nginx image is at hand).

## Sub-tasks
None.
