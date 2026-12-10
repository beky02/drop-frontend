# F109 plan — Claim your prize, phone and desktop

**Auto-approved** (chain mode, lane B; started by the PM, 10 Dec 2026). The lead's scope (10 Dec): ready to plan, size L
(~3–3.5 h), no split, no backlog rows taken.

## Understanding
The three claim pages (`/claim` check your name and phone, `/claim/called` we'll call you, `/claim/status` prize status)
get the owner's final phone boards (row 12) at 360 px, and from 1024 px the Desktop row 6 layout inside the shell's
desktop chrome: a breadcrumb "Your account › …" and a 40 px H1, the main card on the left, the prize card and What happens
next (or the photo consent and the Telegram card) on the right; `/claim/called` is one centred card. The claim's logic
stays as it is: the gate that reads the claim and the drop and sends a claim to the page it belongs on, the one key per
write (`use-claim-writes`), the KYC name lock, the photo consent, the offline and error states. Only the layout and the
copy change, plus one read: the won line ("Won on … · N bids · spent ETB X") comes from the drop's result.

## Doc conflicts and decisions
- **D1 Layout split (F98/F102's way).** The desktop bodies live in one lazy chunk (`features/claim/desktop/`), loaded only
  at 1024 px and wider by `useDesktopLayout()` inside `LazyBoundary` (the phone page as its fallback, the chrome off for
  the visit on a failed chunk). The first load carries only the desktop skeleton (CSS-shown from 1024 px before the width
  is known: the exported HTML and every loading state). Both layouts read the same hooks: the confirm form's state and
  submit move from `confirm-screen.tsx` into `use-confirm-form.ts`; the status page's timeline rows, photo switch, G7 and
  forfeited bodies are exported from `status-screen.tsx`. Desktop CSS is in the chunk's CSS module; the phone restyle is
  in `claim.module.css` (claim routes only), so no new Tailwind utility reaches `/`'s first load (297.55 of 300).
- **D2 Rule 9 on prize status (AC2).** The spec's AC2 names `Me.phoneMaskedOwn`; today's page masks the claim's own
  `contactPhone` with core-ts `maskOwnMsisdn` (the contract's `phoneMaskedOwn` form; the owner, 28 Nov 2026: the claim's
  own number, masked in the app). Kept: it is the number the team calls (it differs from the account's once the winner
  changes it), it needs no `/me` read, and rule 9 holds either way (masked, never the full number). The board draws the
  full number there: rule 9 wins (the spec's planned deviation). Full own number only on `/claim` and `/claim/called`.
- **D3 The won line** (the lead's spec fix 2): `resultQuery` (`GET /drops/{dropId}/result`, the shared query and its
  lifetime; the result page has usually cached it): the date from `closedAt` (else `endedAt`) in the app's `day` format
  ("Nov 12"; am the app's own Gregorian format, not the board's Ethiopian "ኅዳር 3", as every date in the app), `mine.bidsUsed`
  and `mine.spentSantim` through `formatEtb`. Read on `/claim` only (the only page that draws the line), never polled. While
  it is pending, failed or has no `mine`, the card shows without the line and the claim is never blocked. The money line is
  the board's ("the rest as drawn", the spec's Decided); listed for money-copy.md (the PM).
- **D4 Copy as drawn** (the spec's Decided, the owner's "Yes, use it" of 10 Dec): the boards' en and am, copied by
  script and compared character by character: the sub, the name help ("Must match your ID and your telebirr account…"),
  the CTA's am, Not now, What happens next and its three steps (title and line), the called body with "within 24 hours",
  the note, the timeline's am and the board's c2 line, the photo line and its sub, the Telegram card. The KYC name's
  help stays today's `nameHelpKyc` (no board). The am "{name}ን" suffix is the board's.
- **D5 "Calls come from"** (`config.support.callsFrom`, F32b D9; the terms cite it): kept as a second line under the
  board's note when `/config` sends a number (approved copy, no new string). Without one, the board's note alone.
- **D6 `/claim/called`'s way out:** the board's back arrow (→ the finished drops, `BackLink`'s history first) in place of
  today's Close → Home (the owner's 3 Dec choice, before this board). The page's h1 stays "We'll call you".
- **D7 Back targets:** `/claim` and `/claim/called` → `/me/drops/?tab=finished` (as today); `/claim/status` → `/me/` (the
  board's V2Me). The breadcrumb "Your account" → `/me/`. **Not now** (new) → the finished drops (the board's V2MyDrops).
- **D8 c2's line:** the board's "Within 24 hours. Keep your phone close." while the call step is current or ahead; none
  once delivery is agreed (it would read as a promise already kept). The masked number moves to the prize card's line only.
- **D9 Undesigned desktop states** (G7 unreachable, forfeited, only the winner, error, offline, a bad link): the desktop
  frame (breadcrumb and H1; `/claim/called` its H1) with the phone's state in one white card of the main column. G7 keeps
  the photo switch out (as the phone).
- **D10 Kit pieces kept** (`packages/ui` isn't this task's): the white `BackBar` (every inner page's), `PhoneField` with
  its +251 prefix and clear button (the board draws one text), `TextField` with the board's pencil as its decorative
  `trailing` for a name that can be edited, `Button` for the actions where its look matches.
- **D11 The avatar pill drawn current** (the board's ring on the claim pages): not in this task. `top-bar.tsx` is F108's
  (lane A, in flight); a follow-up maps `/claim*` into the pill's current state after F108 merges.
- **D12 Telegram card** (desktop status): `telegramHref(config.support.chatUrl)` from `/config` sent by the server (the
  shared rule: only https t.me / telegram.me), hidden otherwise; the phone keeps its Help button (its board).
- Spec frontmatter: `touches_money: true` (the lead's fix 3: a new ETB amount on screen), so money-reviewer joins.

## Design
- **API:** `awardQuery` and `dropQuery` as today (ClaimGate); `resultQuery(api, dropId, true)` new on `/claim` (`use-won-line.ts`);
  `useConfig` for `claimName`, `support.callsFrom`, `support.chatUrl`. Writes unchanged: `use-claim-writes` (confirm,
  call again: one key per action, reused on a retry) and `use-photo-consent` (one key per tap).
- **No new MSW fixtures:** the won drop's result already has `mine` (2 bids, its spend).
- **Routes:** unchanged (`?code=` with `useDropId` in `<Suspense>`). `DESKTOP_PAGES` gets `/claim`, `/claim/called`,
  `/claim/status` ("everyone": the gate keeps everyone else to "only the winner").
- **Frame:** `ClaimPage` → Suspense fallback = loading frame (phone frame `lg:hidden` + the desktop skeleton from 1024 px).
  `ClaimGate` picks the state, then `ClaimBody`: on desktop the chunk (`LazyDesktopClaim`: `screen` props or a `state`
  node), holding = `ClaimSkeleton`, fallback = the phone page; on the phone (and before the width is known) the phone frame,
  hidden from 1024 px, with the skeleton beside it while loading.
- **Money shown:** only `mine.spentSantim` (formatEtb). No sum, no literal.
- **Error codes:** as today (NETWORK → offline; FORBIDDEN / VALIDATION → only the winner; others → the generic error; the
  write's codes on their fields or the form line). The result read failing hides the won line only.
- **i18n:** `claimConfirm` (won, wonLine, later, nextH, crumb; sub, nameHelp, cta(am), heading(am) as drawn), `claimCallBack`
  (s1–s3 as the board's titles, s1b–s3b, note; body as drawn), `claimStatus` (c1/c3/c4/c3b/c4b am, c2b, share(am), shareSub,
  helpT, helpB). Keys orphaned by the restyle are removed (`yourPrize`, `never`).

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| FinClaim | /claim | empty, filled, name error, KYC | `e2e/claim.ts` (mock db) | claim-confirm-*-{en,am} |
| FinClaimCalled | /claim/called | called | DETAILS_CONFIRMED | claim-called-* |
| FinClaimStatus | /claim/status | confirmed, calling, agreed, out, delivered, photo on/off, refused | claim states | claim-status-* |
| (States G7) | /claim/status | unreachable, forfeited | claim states | claim-unreachable/forfeited-* |
| — | /claim | not yours, loading, error, offline | claim states | claim-not-yours/loading/error/offline-* |
| DeskClaim | /claim | filled at 1440, 1280, 1024; empty + KYC at 1440 | `e2e/desktop-claim.spec.ts` | desk-claim-confirm-{w}-* |
| DeskClaimCalled | /claim/called | 1440, 1024 | same | desk-claim-called-{w}-* |
| DeskClaimStatus | /claim/status | calling at 1440, 1280, 1024; delivered + photo on | same | desk-claim-status-{w}-* |
| — | desktop | unreachable, forfeited, offline, loading skeleton | same | desk-claim-{state}-* |

## Files
- `apps/miniapp/src/features/claim/claim-route.tsx`: the phone/desktop switch, first-paint skeleton, back targets.
- `.../claim/use-confirm-form.ts` (new): the confirm form's state, checks and submit, shared by both layouts.
- `.../claim/confirm-screen.tsx`: phone restyle on the hook; Not now; What happens next.
- `.../claim/called-screen.tsx`: phone restyle; back arrow; steps with lines; the note (+ callsFrom).
- `.../claim/status-screen.tsx`: phone restyle; exports the timeline rows, `PhotoSwitch`, `Unreachable`, `Forfeited`.
- `.../claim/components/claim-prize.tsx`: the boards' prize card (YOU WON + won line on `/claim`; the who line on status).
- `.../claim/components/next-steps.tsx` (new): What happens next, the three steps.
- `.../claim/use-won-line.ts` (new): the result read → "Won on … · N bids · spent ETB X" or null.
- `.../claim/claim.module.css` (new): the phone boards' styles.
- `.../claim/desktop/{desktop-claim-lazy,desktop-claim,claim-skeleton}.tsx`, `desktop.module.css`, `skeleton.module.css`,
  `desktop-claim.test.tsx` (new): Desktop row 6.
- `.../claim/claim.test.tsx`, `claim-view.test.ts`: updated for the copy; new tests (won line, Not now, c2 line, D6).
- `packages/i18n/src/messages/{claimConfirm,claimCallBack,claimStatus}/{en,am}.json`: the boards' strings.
- `apps/miniapp/src/shell/desktop-pages.ts` (+ `desktop-pages.test.ts`): the three entries (appended).
- `e2e/claim.ts`, `e2e/claim.spec.ts`: unchanged (the states read their headings from the copy); `e2e/desktop-claim.spec.ts` (new).
- Outside owns: `e2e/desktop-off-phone.spec.ts` (+3 visits: its own check fails on any DESKTOP_PAGES key it doesn't
  open, as F106/F107 added theirs); `docs/tasks/F109/spec.md` frontmatter (touches_money).

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | `e2e/claim.spec.ts` claim-* (360, en/am, checkScreen); `e2e/desktop-claim.spec.ts` (1440/1280/1024, en/am, checkScreen) | boards matched, a11y and copy checks |
| 1 | `desktop-claim.test.tsx` (each page's desktop body: crumb, H1, cards, buttons, Telegram card hidden without a chat link) | desktop content |
| 2 | `claim.test.tsx` "status never shows the full number" (phone) + `desktop-claim.test.tsx` same at desktop; e2e checkScreen without `ownPhone` on status at both widths | rule 9 |
| 3 | `claim.test.tsx` existing key tests (confirm, retry reuses the key, call again, photo) + the desktop confirm's submit sends one key | idempotency |
| 3 | `claim.test.tsx` "won line from the result" / "no line while the result fails" | D3 |
| 4 | `pnpm size` on the live build | every route < 300 kB |
| 5 | the gate | check-changed, Vitest, build:mock, claim + desktop e2e, size |

## Risks
- **Privacy:** the desktop status must not draw the full number (the board does): unit + checkScreen (any full number off
  H4/H5 fails it). The name is the user's own; the Telegram link only via `telegramHref`.
- **Money:** one amount, the server's `spentSantim`, formatted once; no sum.
- **Idempotency:** the form's submit moves into a hook: today's key tests stay green and run against both layouts.
- **Bundle:** `/claim*` ~281 kB; the desktop bodies are a lazy chunk; phone CSS in a claim-only module; `/` untouched.
- **A11y:** one h1 per page (the BackBar's, the called page's, the desktop H1); the skeleton aria-busy with an sr-only h1;
  Amharic at ≥ 13 px / 1.5 (the help lines at 13 px on desktop, the phone's 12 px help lines → 13 px in am).
- **Merge:** F108 doesn't touch `desktop-pages.ts`; `desktop-off-phone.spec.ts` may meet another lane's visit (keep both).

## Out of scope
- The avatar pill's current ring on claim pages (D11, follow-up after F108).
- The kit's BackBar colour and PhoneField's look (packages/ui).
- A claim smoke against drop-backend (F32b's smoke step is parked; the PM's full smoke on main covers the new result read).

## Sub-tasks
None (the lead: under the ~4 h line).
