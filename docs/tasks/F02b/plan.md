# F02b — plan

Branch `task/F02b-i18n-telebirr-session`.

**Plan gate (20 Nov 2026): approved** as written — C1 (memory + `sessionStorage`), C2 (`{fee}` = `formatEtb`),
C3 (local before consent, sent after consent), C4 (no session outside telebirr), decisions 1–15, one PR.

## Understanding

F02b makes the mini-app usable *as a user*: it opens, signs in silently through telebirr, and keeps that session
across reloads and expired tokens, so every later task can call the API as the user. It also turns
`packages/i18n` from placeholders into the design's real copy with a key check in `pnpm check`, so later tasks
only add keys. The locale comes from the user's `/me` preferences — the server is right — with the last one
cached for the first paint, and a language change is saved with `PATCH /me/preferences`. A first-time user is
sent to `/welcome` (still a placeholder: A1 is F02c). The telebirr bridge gets a typed wrapper with a browser
mock that never reaches a live build.

## Doc conflicts and decisions

**Conflicts between sources (answered at the gate: the proposal, each time):**

- **C1 — token storage.** TDD §2.1 says the refresh session is "an httpOnly cookie where the WebView supports
  it, otherwise in memory". The contract returns both tokens in the JSON body (`Session`) and secures every user
  operation with a bearer header; the spec, CLAUDE.md's lint message and AC 2 ("a reload reuses the stored
  session") say memory + `sessionStorage`. A static export can't set an httpOnly cookie, and memory alone loses
  the session on reload. **Proposed:** memory + one `sessionStorage` key (contract and spec win; TDD §2.1 is
  older). Trade-off: a script injected into the page could read the refresh token (XSS); mitigated by no
  `dangerouslySetInnerHTML`, CSP (F12) and refresh-token rotation with reuse detection (drop-backend B04).
- **C2 — "ETB" in the copy vs `formatEtb`.** The copy writes `"Bid · ETB {fee}"` (21 strings in each language);
  `formatEtb()` returns `ETB 1,250`. **Proposed:** messages take the formatted amount (`"Bid · {fee}"`,
  `fee = formatEtb(santim, locale)`), and the literal "ETB" goes from every message; `common.etb` is dropped.
  The Amharic prefixes still read right (`የ{fee}` → `የETB 10`, `ከ{limit}` → `ከETB 300`), and every amount keeps
  one formatter for grouping, decimals and the minus sign (CLAUDE.md rule 3). The alternative, an amount-only
  formatter in `core-ts`, would leave two ways to print money.
- **C3 — a language change before consent.** drop-backend B04 gates writes until `/me/consent`, so A1's switch
  (F02c) can't `PATCH` before consent. **Proposed:** before consent the change is local only (cache + screen), the
  cached choice wins over `/me` while consent is required, and it is sent with `PATCH /me/preferences` right
  after consent (F02c calls `session.markConsented()` after the `204`). The alternative is no switch before
  consent.
- **C4 — outside telebirr** (a shared link in a browser, no bridge). The design has no screen for it and the
  PRD's only channel is the mini-app. **Proposed:** no session; screens render as for a spectator (public reads
  only); no sign-in prompt, no mock fallback.

**Decisions (no source conflict; listed so you can veto):**

1. **Arrays in the copy** (`detail.rules`, `detail.phases`, `live.introFacts`) are seeded as objects with
   numbered keys (`detail.rules.0` … `5`), so `t("rules.0", { fee })` interpolates and is type-checked; `t.raw()`
   would skip interpolation (`rules.0` has `{fee}`). The key check flattens arrays too, so either form is covered.
2. **Typed messages:** use-intl's `AppConfig` gets `Messages = typeof en` and `Locale = "am" | "en"`; `useT()` is
   the typed `useTranslations`; `useFormatEtb()` returns `(santim) => formatEtb(santim, locale)` for the current
   locale. Everything else in the copy is seeded verbatim (later tasks adjust their own strings — e.g. "10 bids"
   and "1:00" literals belong to F06).
3. **Locale:** `om` → `am` (no Afaan Oromo messages yet; `formatEtb` throws on `om`), `am`/`en` as is. First
   paint from `localStorage["drop.locale"]` (the locale only — F02a security req 6); `/me` wins once loaded and
   updates the cache; a change goes `PATCH /me/preferences` with a new Idempotency-Key per tap, the screen
   changes only on the `200` and follows the answer's `locale`, then `["me"]` is invalidated (never patched). No
   automatic retry (not chargeable, and the contract documents no replay for it).
4. **Session storage:** `sessionStorage["drop.session"]` = `{ accessToken, refreshToken, consentRequired }`,
   checked on read (non-empty strings, a boolean); anything else is removed and the app signs in again. Never
   `localStorage`, a cookie, the URL, the console or an error message (F02a security req 1).
5. **Auth code:** fetched with `getAuthCode()` for each sign-in, sent once in the `POST /auth/telebirr` body,
   never stored or logged; a retried sign-in asks the bridge again (security req 2).
6. **Refresh:** one shared `POST /auth/refresh` for every 401 that arrives while it runs; each request is
   retried once with a clone of itself (same Idempotency-Key and body, new token). A 401 that arrives after the
   refresh finished retries with the current token without refreshing again. `/auth/*` answers never trigger a
   refresh, and the refresh token is only ever sent in `/auth/refresh`'s body (security req 3). Only a refresh
   answered **401** means the session is over: it clears the stored session, signs in again through telebirr and
   retries once. One that fails on the network fails the request as `NETWORK` and keeps the session; any other
   answer (429, 5xx) keeps the session and the request keeps its own 401 (review round 1, Q1). A request sent
   without a token (spectator) never refreshes.
   *Superseded (22 Nov 2026, F05d and F05e):* a refresh token that may have been used is never sent again, and only
   the contract's 429 and 503 answers leave it unused. A refused refresh's request isn't sent again either (F02d D9).
   The current rules are in `apps/miniapp/src/lib/README.md`.
7. **Which bridge in which build (security req 4):** chosen at build time from `API_MODE`, never from
   `isInTelebirr()`. Mock API mode → the mock bridge (`@drop/telebirr/mock`, imported only by
   `src/lib/mocks.ts`, which `api.ts` loads with `import()` in mock mode); live → the real bridge. A live build
   outside telebirr has no session and never falls back to the mock. `scripts/api-mode.mjs`' `MOCK_MARKERS` gain
   `__dropTelebirrMock__` and `test-+251`, so a live `out/` containing either fails the build. There is no
   "live API + mock bridge" mode for a desktop browser against drop-backend's `TELEBIRR_MODE=mock` in this task
   (a follow-up if F12 needs it: it must not reach a production build).
8. **The real bridge:** the method names are unknown (drop-backend `docs/telebirr.md` Q1/Q2). The adapter is
   written against a small `TelebirrNative` interface and unit-tested with a fake; `findNativeBridge()` returns
   `undefined` until Ethio Telecom confirms the names, so `isInTelebirr()` is false and **a live build has no
   session yet, inside telebirr too** (Gaps).
9. **`pay(payload)`** passes the top-up order's `telebirrPayload` through unchanged and resolves to the sheet's
   outcome only (`success` / `failed` / `cancelled`); it never touches the balance — F07 polls
   `GET /wallet/topups/{orderId}` (TDD §2.2). The mock's outcome is set when it is created (and by
   `window.__dropTelebirr` in a mock build) and is independent of the mock API's order status (security req 5).
10. **Sign-in failure** → a full-screen state instead of the route: `NETWORK` shows G3's copy (`states.offTitle`,
    `states.offBody`), anything else a generic "We couldn't sign you in" (new keys `session.errorTitle`,
    `session.errorBody`, English plus a draft Amharic for the copywriter's review); both with "Try again"
    (`common.tryAgain`, ≥ 48 px), which signs in again with a fresh code. Focus moves to the heading when the state
    appears and after a failed retry; the busy button is `aria-disabled` (still focusable) and ignores taps (review
    A1, A2). Unstyled beyond Tailwind basics until F03/F04 (like the placeholders).
11. **Consent routing:** `consentRequired` comes from the session (the `/auth/telebirr` and `/auth/refresh`
    answers). While it is true, any route but `/welcome` is replaced by `/welcome` (`router.replace`); a
    consented user is never redirected, and the route a first-time user opened isn't rendered while the redirect
    lands (review Q8). `session.markConsented()` is for F02c. A language change without a session (outside
    telebirr, a failed sign-in) is local only (review Q5); after consent, a choice whose PATCH fails falls back to
    the server's locale (review Q2).
12. **The mock API** (shared, `packages/api/src/mocks`), all outside the contract and recorded in contract
    request 001: **(a)** a bearer operation called with an expired mock token answers `401 UNAUTHENTICATED`
    (`db.auth.accessTokensValidFrom`: tokens `mock-access-<n>` below it are expired; any other token still passes,
    so existing tests and a token stored before a browser reload keep working); **(b)** `/auth/refresh` rotates:
    a refresh token used once answers 401 the second time (B04 AC 5); **(c)** a **user preset** before load,
    `sessionStorage["drop.mocks.user"] = {"consentVersion": null, "preferences": {"locale": "en"}}` (only
    `consentVersion` and `preferences.*`, checked like the scenario list), and the browser mock writes the user's
    consent and preferences back to it, so they survive a reload like a server's; drops and the wallet still start
    from the sample data on every load (F01d). That gives AC 4 a first-time user and AC 5 a server that remembers.
13. **Query hooks:** `queryKeys.me = ["me"]` and `meQuery(api)` in `packages/api` (`src/queries.ts`), for F04/F10
    to reuse.
14. **Key check:** `scripts/check-i18n.mjs` in `pnpm check`. Fails on an `en` key missing from `am` (or the
    reverse), a placeholder that differs in name or type (`{count}` vs `{count, plural, …}`), a message that isn't
    valid ICU, or a leaf that isn't a string; prints every `TODO(am)` key and passes. It parses with
    `@formatjs/icu-messageformat-parser` (a root devDependency; already in the lockfile under use-intl), so no
    runtime cost.
15. **Existing e2e** that set `drop.locale` (smoke, screens, a11y) also set the mock user's locale, since `/me` now
    wins in a mock build.

## Design

```
telebirr bridge ─getAuthCode()─▶ session ─POST /auth/telebirr─▶ authApi (no token, no refresh)
                                   │  tokens: memory + sessionStorage["drop.session"]
api (createApiClient) ◀─getToken─┤  fetch: session.fetch — 401 → one shared POST /auth/refresh → retry once
                                   └─ store: status, consentRequired → useSession()
providers.tsx: QueryClientProvider › I18nProvider › SessionGate (error screen / redirect to /welcome)
                                                    › LocaleSync (useQuery(meQuery) → setLocale)
```

- **`packages/telebirr`:** `TelebirrBridge { isInTelebirr(); getAuthCode(); pay(payload); close() }`,
  `TelebirrError` (`reason: "unavailable" | "cancelled" | "failed"`), `createTelebirrBridge(native)` +
  `findNativeBridge()` (main entry); `createMockTelebirr({ msisdn?, payOutcome? })` (`./mock` entry; auth code
  `test-+251912345142`, B04's `test-<msisdn>`).
- **`apps/miniapp/src/lib/session.ts`:** `createSession({ authApi, loadBridge, storage, send })` →
  `{ start(), getToken(), fetch(request), retry(), markConsented(), subscribe/getSnapshot }`. Status
  `idle → signing-in → signed-in | anonymous | error`. `getToken()` starts the session if idle and waits for a
  sign-in in progress (a child component's query can fire before the providers' effect).
- **`apps/miniapp/src/lib/api.ts`:** `createAppApi({ baseUrl, startMocks?, loadBridge })` now also builds the
  auth client and the session; exports `api`, `apiReady`, `session`, `API_MODE`. The bridge choice sits here next
  to the mock start because only this file may `import("./mocks")` (lint).
- **Contract → client → hooks:** `POST /auth/telebirr`, `POST /auth/refresh` (session, `authApi`); `GET /me` →
  `meQuery(api)` key `["me"]` (`LocaleSync`); `PATCH /me/preferences` → `useChangeLocale()`
  (`apps/miniapp/src/features/locale/`), key created per call, header `idempotencyHeader(key)`.
  `POST /me/consent` is F02c's.
- **MSW:** the existing auth/me/preferences handlers plus decision 12. No new fixture fields.
- **Error codes:** sign-in `NETWORK` → G3 copy; any other sign-in failure → generic error; a 401 anywhere →
  refresh (above); `CONSENT_REQUIRED` from writes isn't declared by the contract (001) — not mapped here (F02c).
- **Idempotency keys:** `PATCH /me/preferences` — one per locale change, created in `changeLocale()`; the 401
  retry re-sends the same request (same key). The deferred locale PATCH after consent gets its own key.
- **ETB amounts shown:** none (this task only makes `{fee}` take `formatEtb(…)`).
- **i18n keys:** the whole design copy (am + en, 184 leaves → about 183 after dropping `common.etb`), plus
  `session.errorTitle`, `session.errorBody`. `placeholder`, `admin`, `notFound` stay.
- **Live:** none.

## Screens and states

No design frame (A1 is F02c). The sign-in failure state is visible, so it gets screenshots:

| Frame | Route | State | How a test reaches it | Screenshot |
| --- | --- | --- | --- | --- |
| — (G3 copy) | any (`/`) | sign-in failed, offline | `drop.mocks` = `["auth:NETWORK"]` | `session-offline-am.png`, `-en.png` |
| — (generic) | any (`/`) | sign-in failed | `drop.mocks` = `["auth:UNAUTHENTICATED"]` | `session-error-am.png`, `-en.png` |
| A1 placeholder | `/wallet` → `/welcome` | first-time user redirected | `drop.mocks.user` = `{"consentVersion": null}` | — (placeholder; asserted by URL) |

## Files

- `packages/i18n/src/messages/{am,en}.json` — seeded from `docs/design/copy/` (decisions C2, 1) + `session.*`.
- `packages/i18n/src/provider.tsx` — locale store (`createLocaleStore`, `localeStore`, `setLocale`, `getLocale`),
  `toAppLocale`; the provider follows the store (still the only file allowed `localStorage`).
- `packages/i18n/src/format.ts` — `useT`, `useFormatEtb`.
- `packages/i18n/src/app-config.ts` — use-intl `AppConfig` (typed keys; a `.ts` imported for its types by `index.ts`).
- `packages/i18n/src/index.ts`, `package.json` (`@drop/core-ts`), `README.md`.
- `packages/i18n/src/provider.test.tsx`, `messages.test.tsx` — store, mapping, seeded copy in both languages.
- `scripts/check-i18n.mjs`, `scripts/check-i18n.test.mjs` — the key check; `package.json` (`check` runs it,
  devDependency `@formatjs/icu-messageformat-parser`), `pnpm-lock.yaml`.
- `packages/telebirr/src/{bridge,real,mock,index}.ts`, `real.test.ts`, `mock.test.ts`, `package.json` (`./mock`
  export, `sideEffects: false`), `README.md`. (No `vitest.config.ts`: the default node environment fits.)
- `packages/api/src/queries.ts`, `queries.test.ts`, `index.ts`, `README.md` — `queryKeys`, `meQuery`.
- `packages/api/src/mocks/{store,respond,handlers,index,browser,browser-support}.ts`, `auth.test.ts`,
  `browser-support.test.ts`, `contract.test.ts` — decision 12.
- `apps/miniapp/src/lib/session.ts`, `session.test.ts` — the session.
- `apps/miniapp/src/lib/api.ts`, `api.test.ts`, `mocks.ts`, `README.md` — wiring, `loadTelebirr`, the mock bridge.
- `apps/miniapp/src/lib/session-gate.tsx`, `session-gate.test.tsx` — `useSession`, error screen, `/welcome` redirect.
- `apps/miniapp/src/features/locale/{use-change-locale.ts,locale-sync.tsx,locale.test.tsx}` — AC 5.
- `apps/miniapp/src/test/app.ts` — test helper (the app as it boots, against the mock API); added during
  implementation so three test files share it. Never imported by app code.
- `apps/miniapp/app/providers.tsx` — mounts the gate and the locale sync.
- `apps/miniapp/package.json` (`@drop/telebirr`), `next.config.ts` (`transpilePackages` + `@drop/core-ts`,
  `@drop/telebirr`), `vitest.config.ts` (jsdom for the React tests).
- `packages/config/eslint.mjs`, `eslint.test.ts` — `@drop/telebirr/mock` only in `src/lib/mocks.ts`; **loosened
  for tests:** the mini-app's `*.test.*` files and `src/test/**` may import the mocks (they never ship; the server-only
  ban still applies there). Added during implementation: the session tests need the shared mock server.
- `scripts/api-mode.mjs`, `api-mode.test.mjs` — the telebirr mock markers (`__dropTelebirr`, which also covers
  `__dropTelebirrMock__` and the `window.__dropTelebirr` handle, and `test-+251`).
- `e2e/session.spec.ts` (static project) — AC 2, 4, 5 and the token-location check in a browser;
  `playwright.config.ts` (add it to the static project); `e2e/routes.ts` (`presetLocale`).
- `e2e/live.spec.ts` — the live build signs nobody in, stores no session, has no mock bridge.
- `e2e/smoke.spec.ts`, `screens.spec.ts`, `a11y.spec.ts` — the mock user's locale (decision 15); screens and axe add
  the two error states.
- `docs/contract-requests/001-auth-and-consent-errors.md` — what the mocks now answer (decision 12).
- `.claude/skills/frontend-patterns/SKILL.md` — session, `useT`/`useFormatEtb`, `{fee}` = `formatEtb` (asks first).
- `docs/tasks/F02b/{spec,plan,report}.md`, `docs/tasks/README.md` — status.

## Acceptance criteria → tests

| AC | Test file › test name | How it proves it |
| --- | --- | --- |
| 1 | `packages/i18n/src/messages.test.tsx` › `renders in English with amounts from formatEtb`, `› renders in Amharic with the same amounts` | `live.bid`, `detail.rules.0`, `live.today`, `join.note` with `formatEtb` amounts → `Bid · ETB 10` / `ይጫረቱ · ETB 10`… |
| 1 | `messages.test.tsx` › `no message writes ETB itself: every amount comes from formatEtb (plan C2)` | every leaf in both languages is free of a literal "ETB" |
| 1 | `scripts/check-i18n.test.mjs` › `passes the real messages and lists their TODO(am) keys` | exit 0, output names each `TODO(am)` key |
| 1 | `check-i18n.test.mjs` › `fails on an en key missing from am, and names it`, `› fails on a placeholder that differs in name`, `› … in type`, `› fails on arrays that differ between the languages`, `› fails on a message that isn't valid ICU`, `› fails on an am key that en doesn't have, and on a leaf that isn't a string` | exit 1 / an error naming the key and the reason |
| 2 | `apps/miniapp/src/lib/session.test.ts` › `signs in with the bridge's code and sends the access token` | log: `POST /auth/telebirr` (no Authorization, body = the code) then `GET /me` with `Bearer mock-access-1` |
| 2 | `session.test.ts` › `a reload reuses the stored session without a new telebirr code` | a second app on the same storage: no `getAuthCode()`, one `/auth/telebirr` in all |
| 2 | `session.test.ts` › `stores the tokens and consent flag under one sessionStorage key, never the auth code`, `› discards a malformed stored session (…) and signs in again` (4 cases), `› outside telebirr there is no session and no request, and nothing falls back to the mock` | one key with exactly three fields; malformed → fresh sign-in; outside → `anonymous`, no request |
| 2 | `e2e/session.spec.ts` › `signs in with the mock bridge and sends the token; a reload reuses the session without a new code`, `› tokens live in one sessionStorage key only: never localStorage, a cookie or the URL` | mock log before/after reload; `localStorage` holds only `drop.locale`; cookie and URL clean |
| 2 | `e2e/live.spec.ts` › `<route> boots without the mocks` (extended) | live build: no `__dropTelebirr`, no `drop.session`, no `/auth` or `/me` request |
| 3 | `session.test.ts` › `one refresh for any number of parallel 401s, and each request is retried once with its own key` | 5 parallel requests (3 writes): exactly one `/auth/refresh`; each op twice, same Idempotency-Key, 401 then 2xx; the retried body arrived |
| 3 | `session.test.ts` › `a 401 that arrives after the refresh finished is retried with the new token, without refreshing again` | a request held after its token was set; still one refresh |
| 3 | `session.test.ts` › `a failed refresh clears the stored session and signs in again through telebirr, then retries` | `refresh:UNAUTHENTICATED`; storage empty when `getAuthCode()` runs; exact log sequence |
| 3 | `session.test.ts` › `a 401 from /auth/refresh itself never starts another refresh`, `› the refresh token is only ever sent in /auth/refresh's body…`, `› a refresh that fails on the network fails the request as NETWORK and keeps the session`, `› a request without a token (a spectator) is never refreshed` | request spy over every request; counts in the mock log |
| 4 | `session-gate.test.tsx` › `a first-time user is sent to /welcome`, `› a consented user is never sent there`, `› a first-time user already on /welcome stays there`, `› after consent (markConsented) nobody is sent to /welcome again` | `router.replace("/welcome")` called once / never |
| 4 | `e2e/session.spec.ts` › `a first-time user lands on /welcome; a consented one stays where they opened` | URL and heading after load with `drop.mocks.user` |
| 5 | `features/locale/locale.test.tsx` › `is sent with PATCH /me/preferences, and the screen changes only with the server's answer` | PATCH held on its way: still Amharic and busy; released → English; body `{locale:"en"}`, UUID v4 key; `/me` refetched |
| 5 | `locale.test.tsx` › `each change is a new action with a new key`, `› a failed change keeps the current locale`, `› survives a reload: the next page load paints it from the cache and /me confirms it` | two distinct keys; `preferences:NETWORK` → Amharic; a remount on the same storage and mock → English first paint and after `/me` |
| 5 | `locale.test.tsx` › `the server's locale wins over the cache once /me answers`, `› a server locale of om reads Amharic` | cache `en`, server `am` / `om` → Amharic |
| 5 | `locale.test.tsx` › `a change is local only, wins over /me while consent is pending, and is sent right after consent`, `› after consent nothing is sent when the choice already matches the server` | no PATCH before; one PATCH after `markConsented()`; none when equal |
| 5 | `e2e/session.spec.ts` › `the user's /me locale wins over the cache, and the server's answer survives a reload` | cache `am` + server `en` → English; PATCH `am` from the page → reload → Amharic |
| sec 4 | `scripts/api-mode.test.mjs` › `finds the marker … in any file but the worker` (3 new), `› --expect live fails on the mock telebirr bridge alone (F02b)…`; `packages/config/eslint.test.ts` › `the mini-app imports @drop/telebirr/mock only in src/lib/mocks.ts` | build check and lint |
| — | `session-gate.test.tsx` › `shows the generic error with a retry that asks telebirr for a new code`, `› offline shows G3's copy, in Amharic too`, `› keeps the error on screen, with the button busy, while the retry runs`; `e2e/session.spec.ts` › `a failed sign-in shows the error, and Try again signs in with a new code` | the error states and the retry |
| — | `packages/telebirr/src/real.test.ts`, `mock.test.ts` (15); `packages/api/src/mocks/auth.test.ts` (8) | the bridge adapter and mock; the mock's sessions and user preset |

## Risks

- **Security / privacy (main risk):** token leakage (storage, logs, URL), refresh token sent elsewhere, the mock
  bridge in production, a refresh storm revoking the token family. Decisions 4–7, tests above, the build marker
  check, `e2e/live.spec.ts`, security-reviewer. `getAuthCode()` results and tokens never reach `console`.
- **Session correctness:** races between parallel 401s and a refresh in flight; a stale 401 after the refresh.
  Single flight + "token already rotated" check, tests with controlled timing; quality-reviewer.
- **Money:** only formatting — every amount in copy goes through `formatEtb` (C2); the "no ETB literal" test.
- **i18n:** a placeholder renamed in one language would silently print `{fee}` — the key check compares names
  and types; Amharic copy reviewed by a native copywriter before pilot (design-spec §7), the new error strings
  included.
- **Accessibility:** the error screen has an `h1`, a real `<button>` ≥ 48 px; axe runs on it in the screens
  states (added to `a11y.spec.ts`).
- **Bundle:** session + bridge + locale sync ≈ 3–4 kB gz in every route (all routes need the session); the
  messages JSON grows from ~1 kB to ~6 kB gz per language (both languages ship, as today). Expect ~225 kB of
  300 kB (F01d: 214.9 kB); perf-budget.
- **Live / clock:** not touched.

## Out of scope

- A1 (Welcome) and the language switch UI (F02c); Settings (F10); `POST /me/consent`.
- `CONSENT_REQUIRED` answers from writes → A1 (not declared by the contract, 001; F02c).
- Refetching locale-dependent server text (ledger labels, share text) after a locale change (F10/F04 when they
  show it).
- The real bridge's method names (Ethio Telecom), a live-API + mock-bridge dev mode (follow-up), proactive token
  refresh before expiry.

## Sub-tasks

None. The estimate is ~2,300 changed lines, of which ~430 are the seeded JSON and ~1,100 tests; the i18n seeding
and the session meet in the locale (AC 5), so one PR reviews them together. Say so at the gate if you'd rather
split it (i18n seeding + key check / bridge + session + locale).
