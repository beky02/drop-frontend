# F02b — report

## Review brief

- **i18n** (`packages/i18n`): design copy seeded (`{fee}` takes `formatEtb` output, no "ETB" literal; lists → numbered
  keys); typed keys (`app-config.ts`); `useT`, `useFormatEtb`; a locale store the app sets; `scripts/check-i18n.mjs` in `pnpm check`.
- **telebirr** (`packages/telebirr`): `TelebirrBridge`, the real adapter (`findNativeBridge()` is a TODO → a live build has
  no session yet), the mock in `@drop/telebirr/mock`.
- **session** (`apps/miniapp/src/lib/{session,api,session-gate}.ts(x)`, `features/locale/*`, `app/providers.tsx`): sign-in,
  `sessionStorage["drop.session"]`, one shared refresh + one re-send of the same request, `/welcome` redirect, sign-in
  error with retry, locale from `/me`, PATCH on change (local before consent, sent after).
- **mocks** (`packages/api/src/mocks/*`, outside the contract, contract request 001): expired-token 401, refresh rotation
  with reuse detection, a user preset that the browser mock writes back so it survives a reload.
- **guards:** lint (`@drop/telebirr/mock` only in `src/lib/mocks.ts`; the mini-app's tests and `src/test/**` may import
  mocks), live-build markers (`scripts/api-mode.mjs`), `e2e/live.spec.ts`, `e2e/session.spec.ts`.
- **Risk:** token handling and the refresh race (`session.ts`); the mock bridge reaching a live build; the
  locale/consent interplay (`locale-sync.tsx`).
- **Your decisions at the gate:** C1 memory + `sessionStorage`; C2 `{fee}` = `formatEtb`; C3 local before consent, sent
  after; C4 no session outside telebirr.
- **Not done:** A1 and the language switch UI (F02c), `CONSENT_REQUIRED` → A1, the real bridge's names, a live-API +
  mock-bridge dev mode.

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| typecheck, lint (boundaries), unit tests | PASS | `pnpm check` (turbo: 30 tasks) |
| repo-script tests | PASS (90) | `pnpm run test` |
| am/en key check | PASS (5 `TODO(am)` listed) | `node scripts/check-i18n.mjs` |
| contract types | PASS | `node scripts/sync-contracts.mjs --check-generated` |
| Prettier, static-export source guard | PASS | `pnpm format:check`, `check-static-export.mjs --source` |
| live build: static export + mock-free (incl. the telebirr markers) | PASS | `pnpm build` |
| size budget | PASS — 226.76–226.97 kB of 300 kB per route | `pnpm size` |
| live-build e2e | PASS (14) | `playwright test --project=live` |
| mock build + static e2e (smoke, axe, mocks, session) | PASS (74) | `pnpm build:mock && playwright test --project=static` |
| dev e2e (reused your running `pnpm dev`) | PASS (2) | `E2E_DEV=1 playwright test --project=dev` |

`pnpm verify` passed on the first run; no test passed only on retry. Unit tests: core-ts 132 (golden rows unchanged
from F02a), config 40, telebirr 15, live 16, api 326, i18n 14, mini-app 38, repo scripts 90 — **671**.

**Size** for the next perf review: **226.76–226.97 kB** per route (live; F01d/F02a: 214.68–214.91). +12 kB: the seeded
messages (both languages ship in every route, as before — now ~10× the copy), the session, the bridge adapter, the
locale sync and TanStack's `useQuery`/`useMutation`.

## Tests proven

Each new acceptance test was seen failing against a deliberate break, then the code was restored.

| Test | What was broken |
| --- | --- |
| `check-i18n.test.mjs › fails on an en key missing from am, and names it`, `› fails on arrays that differ…` | the missing-key branch disabled (`if (false)`). First version stayed green (the key was still named, as invalid ICU): assertions now name the reason (`am live.leading: missing`) |
| `check-i18n.test.mjs › fails on a placeholder that differs in type`, `› collects argument names and types…` | arguments compared by name only |
| `check-i18n.test.mjs › passes the real messages and lists their TODO(am) keys`, `› allows TODO(am) but reports it…` | TODO(am) keys not collected |
| `check-i18n.test.mjs › fails on a message that isn't valid ICU` | parse errors swallowed (`args: []`). First version stayed green (reported as differing placeholders): now asserts `not valid ICU` |
| `check-i18n.test.mjs › fails on an am key that en doesn't have…` | the extra-am-key check disabled |
| `provider.test.tsx › maps the contract's locales…` | `toAppLocale` mapped `om` to English |
| `provider.test.tsx › notifies subscribers only when the locale changes` | every `setLocale` notified; then none did (also fails `› follows setLocale…`) |
| `provider.test.tsx › caches the locale and nothing else`, `› follows setLocale…` | the cache write removed |
| `messages.test.tsx › renders in English / Amharic with amounts from formatEtb` | `useFormatEtb` returned `String(santim / 100)` |
| `real.test.ts › pay passes the server's payload through unchanged…` | `pay` sent a copy (`{ ...payload }`) |
| `real.test.ts › an empty code or a failing bridge is a failed sign-in; the code never appears…` | the native error kept as `cause`. First version stayed green (the fake error quoted no code): now the native error quotes a code and a number |
| `real.test.ts › pay reads an unknown answer… as failed` | an unknown outcome passed through |
| `real.test.ts › outside telebirr getAuthCode fails as unavailable, and nothing falls back to a mock` | no native bridge → returned the mock code |
| `mock.test.ts › simulates each pay outcome…`, `› can start with an outcome…` | the mock's `pay` always answered `success` |
| `auth.test.ts › an expired mock access token answers 401…`, `contract.test.ts › answers outside the contract… 401 for an expired session` | the expiry check in `serve()` removed |
| `auth.test.ts › the auth operations never answer 401…`, `› a token issued after the expiry… still pass` | the expiry check applied to `/auth/*` too |
| `auth.test.ts › a refresh token works once; reusing it answers 401 and revokes the whole session family` | reuse not detected; then the family not revoked |
| `auth.test.ts › consent and preference changes reach onUserChange…` | `POST /me/consent` didn't report the change |
| `auth.test.ts › refuses a preset field…`, `browser-support.test.ts › refuses JSON it can't read…` | the preset not checked |
| `session.test.ts › one refresh for any number of parallel 401s…` | no single flight (`refreshing = …` per 401); then the retry sent a new Idempotency-Key |
| `session.test.ts › a 401 that arrives after the refresh finished… without refreshing again` | the "token already rotated" check removed |
| `session.test.ts › a failed refresh clears the stored session and signs in again…` | signed in again before clearing the stored session |
| `session.test.ts › a 401 from /auth/refresh itself never starts another refresh` | `/auth/*` answers went through the refresh path |
| `session.test.ts › a reload reuses the stored session without a new telebirr code` | the stored session ignored |
| `session.test.ts › discards a malformed stored session (…)` | the stored value's shape not checked (3 of the 4 cases fail; "not JSON" is caught by `JSON.parse`) |
| `session.test.ts › a refresh that fails on the network fails the request as NETWORK and keeps the session` | a NETWORK refresh treated as refused (signed in again) |
| `session.test.ts › … on the network is the offline error` | every sign-in failure reported as `failed` |
| `session.test.ts › a first-time user's session says consent is required, and markConsented() clears it` | `markConsented()` didn't persist |
| `session.test.ts › is an error with a retry that asks telebirr for a new code`, `› a failed refresh… signs in again` | a retried sign-in reused the first auth code |
| `session-gate.test.tsx › a consented user is never sent there`, `› after consent… nobody is sent to /welcome again` | redirected whatever `consentRequired` said |
| `session-gate.test.tsx › a first-time user is sent to /welcome` | the redirect removed |
| `session-gate.test.tsx › a first-time user already on /welcome stays there` | redirected from `/welcome` too |
| `session-gate.test.tsx › shows the generic error with a retry that asks telebirr for a new code` | "Try again" called `start()` (the same finished sign-in) instead of `retry()` |
| `session-gate.test.tsx › offline shows G3's copy, in Amharic too` | the offline copy never chosen |
| `session-gate.test.tsx › keeps the error on screen, with the button busy…` | `aria-busy` never set |
| `locale.test.tsx › is sent with PATCH…, and the screen changes only with the server's answer`, `› a failed change keeps the current locale` | the screen switched before the PATCH (optimistic) |
| `locale.test.tsx › each change is a new action with a new key` | one module-level key reused for every change (the mock refuses it with 422) |
| `locale.test.tsx › is sent with PATCH…`, `› survives a reload…`, `› … sent right after consent` | `/me` not invalidated after the PATCH |
| `locale.test.tsx › the server's locale wins over the cache…`, `› a server locale of om reads Amharic` | `/me`'s locale never applied |
| `locale.test.tsx › a change is local only…`, `› after consent nothing is sent when the choice already matches` | PATCHed before consent; then not sent after consent; then sent even when equal |
| `api-mode.test.mjs › finds the marker __dropTelebirrMock__ / __dropTelebirr / test-+251912345142…`, `› --expect live fails on the mock telebirr bridge alone` | (test first) failed before the markers were added to `MOCK_MARKERS` |
| `e2e/session.spec.ts › signs in…; a reload reuses the session…`, `› a first-time user lands on /welcome…`, `› the user's /me locale wins… survives a reload` | one mock build with three breaks: the stored session ignored, the `/welcome` redirect removed, the browser mock not writing the user back — exactly these three failed, the other two passed |

## Self-review

- **Server is right:** the locale changes only on the `PATCH /me/preferences` 200, to the answer's locale; `/me` is
  invalidated, never patched; consent routing reads the server's `Session.consentRequired`. No money is shown.
- **Money:** no amount math; messages take `formatEtb` output (no "ETB" literal left — test); no `/ 100`, `toFixed`,
  `parseFloat` in the diff.
- **Clock:** not touched; no `Date.now()` or `setInterval` in the diff.
- **Idempotency:** one key per locale change, made in `changeLocale()` (test: two changes, two keys); the 401 re-send is
  a clone with the same key (test asserts the key twice in the mock log); the PATCH after consent gets its own key.
- **New values:** the locale (store ← `/me` and PATCH answers; first paint ← cache), `consentRequired` (session ←
  `/auth/*` answers, `markConsented()`), the access token (session → `getToken`, never stored elsewhere) — each read
  where it belongs (grep).
- **Async tests:** waits target the data asserted (one weak wait — `patches()` length 0 — replaced by waiting for the
  PATCH to reach the network).
- **Static export:** no server features; `usePathname`/`useRouter` only in a client component; the live build writes
  one HTML per route (`static export (out) OK`).
- **Boundaries and privacy:** `@drop/telebirr` imports nothing; `@drop/i18n` imports only `core-ts`; the mock bridge only
  via `src/lib/mocks.ts` (lint) and absent from the live `out/` (markers); no phone number shown.
- **Copy:** every string through `@drop/i18n` in am and en; no banned word in the messages; 5 `TODO(am)` (4 from the
  design copy, 1 from F01a).
- **Screens:** `session-error` and `session-offline` in am and en (`pnpm screens`), placeholders still in their locale.
- **Docs:** the plan's Files and AC → tests use the real file and test names.
