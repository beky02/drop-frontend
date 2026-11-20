---
id: F02b
title: "Split from F02: i18n, telebirr bridge and session"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F01]
frames: []
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F02b — i18n, telebirr bridge and session

**Design frames:** — (A1 is F02c)  
**Depends on:** F01  
**Read first:** CLAUDE.md, docs/tasks/F02/spec.md, docs/tasks/F02/plan.md, docs/tdd.md §2.1/§7/§9,
docs/decisions/ADR-F05-i18n.md, contracts/ `POST /auth/telebirr`, `POST /auth/refresh`, `GET /me`,
`POST /me/consent`, `PATCH /me/preferences`, docs/contract-requests/001, drop-backend `docs/telebirr.md` and
`docs/tasks/B04/spec.md`

## Goal
Opening the mini-app signs the user in through telebirr with no password, keeps the session across reloads and
expired tokens, sends a first-time user to `/welcome`, and renders every screen in the user's language from
`/me` — so every feature task after it can call the API as the user and only write copy keys.

## Scope
- `packages/i18n`: messages seeded from `docs/design/copy/{am,en}.json`; `IntlProvider` (use-intl); `useT()`; the locale from
  `/me.preferences.locale` (cached in `drop.locale` for the first paint); a language change sent with
  `PATCH /me/preferences` and applied from its answer; the am/en key check in `pnpm check` (every `en` key in `am`,
  same ICU placeholders; `TODO(am)` allowed but reported).
- `packages/telebirr`: `getAuthCode()`, `pay(payload)`, `close()`, `isInTelebirr()`; the real implementation calls
  the telebirr JS bridge (method names TODO — drop-backend `docs/telebirr.md`); the browser mock returns
  `test-+251912345142` (drop-backend B04's `test-<msisdn>` codes) and simulates pay success / failure / cancel.
- `apps/miniapp/src/lib/session.ts`: on load → stored session or auth code → `POST /auth/telebirr` → tokens in
  memory + `sessionStorage` (no cookies); the API client's `getToken`; one shared refresh on a 401, then the
  request retried once with the same Idempotency-Key; `consentRequired` → `/welcome` (the placeholder until
  F02c); a session call that fails → the generic error with a retry.

Out (do not build here): the A1 screen and the language switch UI (F02c); Settings (F10).

## Acceptance criteria
1. The seeded messages render in am and en, and `pnpm check` fails on an `en` key missing from `am` or a
   placeholder that differs; `TODO(am)` strings are listed in its output.
2. Opening the mini-app with the mock bridge signs in, and API requests carry the access token; a reload reuses
   the stored session without a new telebirr code.
3. A 401 triggers exactly one `POST /auth/refresh` for any number of parallel requests, and each is retried once
   with its original Idempotency-Key (asserted in MSW); a failed refresh signs in again through telebirr.
4. A first-time user (`consentRequired: true`) lands on `/welcome`; a consented user is never sent there.
5. A locale change is sent with `PATCH /me/preferences`, the screen follows the server's answer, and the choice
   survives a reload.

## Notes
Split from F02 on 20 Nov 2026 (`docs/tasks/F02/plan.md`, Sub-tasks). Open points for its plan gate:
- **"ETB" in the copy vs `formatEtb`.** The design copy says `"Bid · ETB {fee}"`, `"የETB {fee} መግቢያ"`, while
  `formatEtb()` (F02a) returns `ETB 1,250`. Seeding must pick one: messages with `{fee}` = `formatEtb(…)` (drop
  the literal "ETB" from ~40 strings) or an amount-only formatter.
- **Arrays in the copy** (`detail.rules`, `detail.phases`, `live.introFacts`): use-intl reads them with `t.raw()`
  or as numbered keys; the key check must cover both languages' arrays.
- **Consent gates writes.** drop-backend B04: write APIs return `CONSENT_REQUIRED` until `/me/consent`, so a
  language change before consent can't be `PATCH`ed (contract request 001 asks which operations it gates).
- **The mock forgets on reload** (F01d: every page load starts from the sample data, whose user has already
  consented). AC 4 needs a first-time user, and AC 5 a server that remembers the locale across a reload: a mock
  preset for a new user and mock state kept in `sessionStorage` across reloads, or another way.
- **Which bridge in which build.** The mock bridge in mock mode; in a live build, the real bridge inside telebirr
  — and outside it (a desktop browser against drop-backend's `TELEBIRR_MODE=mock`)? The mock must stay out of
  the production bundle, as the API mocks do (F01d).
- **Token storage.** This spec says memory + `sessionStorage`; TDD §2.1 says an httpOnly cookie where the WebView
  supports one, otherwise memory. The static export can't set an httpOnly cookie itself.
- **Outside telebirr** (a shared link opened in a browser, no bridge): no session — spectator answers only, or a
  screen? The design has none.
- `/me.preferences.locale` may be `om` (contract); there are no Afaan Oromo messages yet.
- `/me.preferences.locale` → the app's locale must map `om` explicitly (to `am` until there are messages):
  `formatEtb` (F02a) throws on any locale but `am` / `en`.

From F02a's security review (20 Nov 2026) — requirements to settle at this plan gate:
1. Tokens in memory + one named `sessionStorage` key; never `localStorage`, a cookie, the URL, the console,
   analytics or error reports. A malformed stored session is discarded. Clear it on a failed refresh before signing
   in again. A Playwright check that `localStorage` and `document.cookie` hold no token after sign-in.
2. The auth code is used once, never stored or logged; a retried sign-in calls `getAuthCode()` again.
3. A 401 from `/auth/refresh` itself never starts another refresh; the refresh token goes only to `/auth/refresh`.
4. The mock bridge stays out of the production bundle, as an acceptance criterion with a build check (like F01d's
   MSW guard): chosen at build time, never from `isInTelebirr()` at runtime; the live `out/` contains neither the
   mock module nor `test-+251`; a live build outside telebirr has no session and never falls back to the mock.
5. `pay(payload)` passes the `POST /wallet/topups` payload through unchanged; a successful `pay()` never changes
   the balance — the app polls `GET /wallet/topups/{orderId}` (TDD §2.2); the mock's success goes the same way.
6. The `drop.locale` cache holds the locale only — nothing else from `/me`.
7. For drop-backend (not ours): `test-<msisdn>` codes must be refused unless `TELEBIRR_MODE=mock`.
