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

**Final run, after the review fixes:** `pnpm verify` PASS — unit tests 690 (core-ts 132, config 44, telebirr 15, live 16,
api 327, i18n 15, mini-app 49, repo scripts 92), e2e live 14, static 74, dev 2; nothing flaky; size **226.90–227.10 kB**
per route. `pnpm screens --grep session` re-taken after the fixes (4 PNGs).

First run (before review): `pnpm verify` passed on the first try; no test passed only on retry. Unit tests: core-ts 132 (golden rows unchanged
from F02a), config 40, telebirr 15, live 16, api 326, i18n 14, mini-app 38, repo scripts 90 — **671**.

**Size** for the next perf review: **226.76–226.97 kB** per route (live; F01d/F02a: 214.68–214.91). +12 kB: the seeded
messages (both languages ship in every route, as before — now ~10× the copy), the session, the bridge adapter, the
locale sync and TanStack's `useQuery`/`useMutation`.

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 — seeded copy in am/en; `pnpm check` fails on a missing key or differing placeholder; TODO(am) listed | MET | `messages.test.tsx` (4) PASS; `check-i18n.test.mjs` (12) PASS; `node scripts/check-i18n.mjs` in `pnpm check`: "5 TODO(am) strings wait for a native copywriter: live.finalTopupPaused, live.spectator, live.feeChanged, wallet.returnBtn, admin.signInTitle" |
| 2 — mock bridge signs in, requests carry the token, a reload reuses the session | MET | `session.test.ts › signing in` (8) PASS; `e2e/session.spec.ts › signs in…; a reload reuses the session without a new code`, `› tokens live in one sessionStorage key only…` PASS; `e2e/live.spec.ts` (14) PASS — no session, no mock bridge in the live build |
| 3 — one refresh for any number of parallel 401s, each retried once with its key (MSW); a failed refresh signs in again | MET | `session.test.ts › expired tokens` (11) PASS — the MSW log shows one `/auth/refresh` and each write twice with the same Idempotency-Key, 401 then 2xx |
| 4 — first-time user → `/welcome`; a consented user never | MET | `session-gate.test.tsx › consent routing` (5) PASS; `e2e/session.spec.ts › a first-time user lands on /welcome; a consented one stays…` PASS |
| 5 — locale change via `PATCH /me/preferences`, screen follows the answer, survives a reload | MET | `locale.test.tsx` (13) PASS incl. `› the screen follows the locale the PATCH answer carries`; `e2e/session.spec.ts › the user's /me locale wins over the cache, and the server's answer survives a reload` PASS |
| F02a security reqs 1–6 | MET | see the security review (PASS) and the tests in the plan's AC table; req 7 is drop-backend's (Contract requests) |

## Screens

No design frame (A1 is F02c); the sign-in error state is new and unstyled until F03/F04 (plan decision 10).

| Frame | State | am | en | Matches? |
| --- | --- | --- | --- | --- |
| — (G3 copy) | sign-in failed, offline | `session-offline-am.png` | `session-offline-en.png` | design-spec §6 copy; Amharic 16 px / 1.5, button 48 px |
| — (generic) | sign-in failed | `session-error-am.png` | `session-error-en.png` | new copy (draft Amharic, for the copywriter) |
| placeholders | every route | `*-placeholder-am.png` | `*-placeholder-en.png` | unchanged; English stays English (mock user locale preset) |

## Tests proven

Each listed test was seen failing against a deliberate break (or, where noted, before its fix existed), then the code
was restored. Tests not listed here are covered by a listed one guarding the same line (named in the AC table).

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
| **Review round 1** | |
| `session.test.ts › a refresh answered 429 RATE_LIMITED / a bare 500 keeps the session…` (Q1) | failed before the fix (the old code signed in again / failed as NETWORK); fail again with the old branch restored |
| `session.test.ts › a request started while a refresh runs waits for it…` (Q11) | `getToken()` no longer waited for the refresh in flight |
| `session.test.ts › a request that went out without a token is never retried with one…` (S1) | the tokenless-request guard removed. The old spectator test stayed green against it (anonymous sessions have no tokens to refresh with): this case was added |
| `session.test.ts › a 401 that arrives after the refresh finished…` (Q9, wait strengthened) | the "token already rotated" check removed |
| `session.test.ts › stores the tokens… never the auth code` (S4) | the auth code written to storage |
| `session.test.ts › the refresh token is only ever sent in /auth/refresh's body…` (S4) | the refresh token added as an `X-Refresh` header on every request. First version stayed green (the helper recorded only Authorization): it now records every header |
| `session.test.ts › outside telebirr there is no session…` (S4) | "not in telebirr" reported as a failed sign-in |
| `auth.test.ts › a refresh token the mock never issued answers 401` (Q12) | failed before the fix |
| `locale.test.tsx › the screen follows the locale the PATCH answer carries` (S2) | `onSuccess` applied the requested locale |
| `locale.test.tsx › a change is local only… sent once, right after consent`, `› after consent nothing is sent…` (Q3, rewritten) | PATCHed before consent; then sent even when equal |
| `locale.test.tsx › if the PATCH after consent fails, the screen follows the server's locale` (Q2) | failed before the fix; fails again without the `onError` |
| `locale.test.tsx › a re-sign-in while consent is still pending is not consent` (Q4) | failed before the fix. Its three guards overlap (the consent-flip effect, the effect's signed-in check, `changeLocale`'s status check), so removing one alone stays green |
| `locale.test.tsx › outside telebirr… a change is local only` (Q5) | `changeLocale` PATCHed without a session |
| `locale.test.tsx › returning to the page doesn't refetch /me…` (P1) | `refetchOnWindowFocus: false` removed. First version focused while the first fetch was in flight and also caught a request leaking from the previous test: it now waits for the query's own state, and the S2 test waits for its held request |
| `session-gate.test.tsx › moves focus to the error's heading…` (A1) | no focus; then focus only on mount (not after a failed retry) |
| `session-gate.test.tsx › keeps the error on screen, with the button busy but focusable…` (A2) | `disabled` instead of `aria-disabled`; then a second tap started a second retry |
| `session-gate.test.tsx › a first-time user never sees the route… before the redirect` (Q8) | the route rendered while redirecting |
| `check-i18n.test.mjs › fails on an empty or blank message…`, `› fails on Amharic that is still English…` (A3) | the blank check removed; then the Ethiopic check removed |
| `messages.test.tsx › keys are typed…` (A5) | `app-config.ts` emptied: `tsc` fails with TS2578 (unused `@ts-expect-error`) |
| `eslint.test.ts › … import() (@drop/telebirr/mock) only from src/lib/api.ts`, `› shipping code never imports the test helpers (…)` (SEC1, SEC2) | failed before the lint change (4 cases) |

## Review findings

Panel: spec-verifier PASS, quality-reviewer FAIL (3 MAJOR), money-reviewer PASS, security-reviewer PASS, a11y-i18n FAIL
(1 MAJOR), perf-budget PASS, contract-keeper PASS. No BLOCKER, so no re-review; every fix has a test that failed
without it (Tests proven, review round 1).

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| Q1 | quality (+ contract-keeper C2, security note) | MAJOR | Any coded refresh failure (429, coded 5xx) was read as "revoked" | Fixed in 4e0a4ba: only a 401 refuses; others keep the session, the request keeps its 401 |
| Q2 | quality | MAJOR | The PATCH after consent was fire-and-forget; a failure left screen and server apart | Fixed in 24e885e: a failure applies the server's locale |
| Q3 | quality | MAJOR | "Local before consent" assertions couldn't fail; one test slept | Fixed in 24e885e: assert on requests that left the client after a request barrier; total count; no sleep |
| A1 | a11y-i18n | MAJOR | The error screen swapped in with no focus move or announcement | Fixed in 1576229: focus the heading on show and after a failed retry |
| Q4 | quality | MINOR | A re-sign-in (`consentRequired: false` while signing in) looked like consent | Fixed in 24e885e |
| Q5 | quality | MINOR | Without a session a change PATCHed without a token | Fixed in 24e885e: local only |
| Q6 | quality | MINOR | Effect depended on all of `me`; `return changeLocale(...)` | Fixed in 24e885e (refactor; no behaviour test possible) |
| Q7 | quality | MINOR | A 5xx refresh surfaced as NETWORK ("offline") | Fixed with Q1 (the request keeps its 401) |
| Q8 | quality (+ a11y, spec notes) | MINOR | The route flashed (and could fetch) before the `/welcome` redirect | Fixed in 1576229 |
| Q9 | quality | MINOR | A no-op wait in the stale-401 test | Fixed in 4e0a4ba |
| Q10 | quality | MINOR | `markConsented()` outside `act`, asserted on the snapshot | Fixed in 1576229 |
| Q11 | quality | MINOR | No test for getToken waiting on a refresh | Fixed in 4e0a4ba (test added) |
| Q12 | quality (+ spec note) | MINOR | The mock accepted refresh tokens it never issued | Fixed in 4e0a4ba |
| Q13 | quality | MINOR | `TODO(telebirr)` named no follow-up | Fixed in ef24520 (points at the follow-up below) |
| Q14 | quality | MINOR | Bare `setLocale`/`getLocale` exports invited bypassing the server | Fixed in 24e885e: removed |
| S1 | spec-verifier | MINOR | The spectator test could never fail | Fixed in 4e0a4ba: a real 401 + the signed-in tokenless case |
| S2 | spec-verifier | MINOR | "Follows the server's answer" untested apart from the request | Fixed in 24e885e (test with a differing answer) |
| S3 | spec-verifier | MINOR | Security req 7 (drop-backend) not handed over | Listed under Contract requests |
| S4 | spec-verifier | MINOR | "Tests proven" claimed more than it showed | Fixed: 3 more breaks recorded, the claim narrowed |
| A2 | a11y-i18n | MINOR | Busy retry `disabled` (drops focus); no busy label | Fixed in 1576229: `aria-disabled`, taps ignored. A busy label needs new copy → follow-up |
| A3 | a11y-i18n | MINOR | The key check passed blank or untranslated Amharic | Fixed in 8177e3e |
| A4 | a11y-i18n | MINOR | Draft Amharic not listed for the copywriter | Fixed in 8177e3e (i18n README) |
| A5 | a11y-i18n | MINOR | No test proves keys are typed | Fixed in 8177e3e (deliberate `@ts-expect-error` negative assertion) |
| A6 | a11y-i18n | MINOR | No plural forms in `{count}` strings; durations in `detail.rules.4` | Follow-up (owning tasks F04/F10) |
| SEC1 | security | MINOR | `import()` of `@drop/telebirr/mock` passed lint | Fixed in b1bda0f |
| SEC2 | security | MINOR | Shipping code could import `src/test/*` (which imports the mocks) | Fixed in b1bda0f |
| SEC3 | security | MINOR | Stale `NEXT_PUBLIC_TELEBIRR_MODE` in `.env.example` | Follow-up for you: `.env*` edits are blocked here |
| C1 | contract-keeper | MINOR | The mock's 401 also covers public operations; 001 didn't say | Fixed in ef24520 (001 asks drop-backend) |
| C3 | contract-keeper | MINOR | drop-backend's contract is at 0.1.1 (ours 0.1.0) | Pre-existing on main → separate `contracts: sync 0.1.1` PR |
| M1 | money | MINOR | "10 bids" hard-coded in copy; ladders may be shorter | Follow-up (F06 plan) |
| M2 | money | MINOR | No "Join drop · Free" key for A3 (design-spec §8.5) | Follow-up (F04) |
| M3 | money | MINOR | Nothing forces `formatEtb` output into amount placeholders at the type level | Follow-up (optional branded type), exact-string tests meanwhile |
| P1 | perf | MINOR | `/me` refetched on every focus | Fixed in 24e885e |
| P2 | perf | MINOR | Both languages ship in every route (~3 kB) | Follow-up when the budget tightens |

Notes (no decision needed):
- A refused refresh followed by a failed telebirr sign-in replaces the whole route — mid-drop that unmounts the live room
  (perf note). Rare (a 401 on refresh, then telebirr failing); F05/F06 decide whether the live room keeps a spectator
  view instead.
- `consentRequired` in sessionStorage is client-editable: the redirect is UX; drop-backend enforces consent (001).
- A server locale of `om` with an Amharic choice before consent sends nothing (both read Amharic today).
- The `/welcome` redirect drops the deep link the user opened; F02c decides whether to keep a "return to" (internal
  routes only, F02a security review).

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

## Gaps

- **A live build has no session yet, inside telebirr too** (plan decision 8): `findNativeBridge()` returns `undefined`
  until Ethio Telecom confirms the JS bridge's method names (drop-backend `docs/telebirr.md` Q1/Q2). The session, refresh
  and consent logic is proven against the mock bridge and the mock API only.
- The mock's 401 on expired tokens and refresh rotation are our reading of B04 (contract request 001); the real
  backend's answers on public operations are asked there.
- `CONSENT_REQUIRED` from writes is not mapped to A1 (undeclared, 001; F02c).
- Amharic copy (the design's and the two drafts) awaits a native copywriter (design-spec §7).
- Screenshots come from desktop Chromium (ADR-F07): Android's Ethiopic font is checked in F12's UAT.

## What changed

- `packages/i18n`: the design copy seeded in am and en (amounts take `formatEtb` output, lists are numbered keys),
  typed keys, `useT`, `useFormatEtb`, a locale store; `scripts/check-i18n.mjs` in `pnpm check`.
- `packages/telebirr`: the bridge interface, the real adapter (names still TODO) and a mock kept out of live builds by
  lint and a build check.
- The mini-app session: telebirr sign-in, tokens in memory + one `sessionStorage` key, one shared refresh with a single
  re-send of the same request, the `/welcome` redirect, the sign-in error with retry, the locale from `/me` and PATCHed
  on change (local before consent, sent after).
- The shared mocks: expired-token 401, refresh rotation, a user preset that survives a reload in the browser.

## Deviations from the design

- The sign-in error screen has no design frame: it uses G3's copy offline (design-spec §6) and new generic copy
  otherwise, styled with Tailwind basics until F03's tokens (plan decision 10).
- The copy writes "ETB" through `formatEtb` instead of in the message (plan C2, your decision): the rendered text is
  identical to the design's.

## Contract requests

- [001 — auth and consent errors](../../contract-requests/001-auth-and-consent-errors.md) (updated in F02b): the
  expired-token 401 (incl. public operations), refresh rotation and reuse, and which operations consent gates.
- **For drop-backend (not a contract change):** `test-<msisdn>` auth codes must be refused unless `TELEBIRR_MODE=mock`
  (F02a security review, req 7) — B04's spec doesn't say so yet.

## Follow-ups

- **telebirr bridge names:** wrap telebirr's real JS bridge in `findNativeBridge()` once Ethio Telecom answers
  `docs/telebirr.md` Q1/Q2 (until then a live build has no session).
- **`contracts: sync 0.1.1`** (separate PR): drop-backend added `ErrorCode.INTERNAL` and `Problem.errors`.
- `.env.example`: remove `NEXT_PUBLIC_TELEBIRR_MODE` (nothing reads it; `NEXT_PUBLIC_API_MODE` picks the bridge) — `.env*`
  is protected here (SEC3).
- F04: a "Join drop · Free" key for A3 (M2); plural forms for `{count}` strings, am and en together (A6).
- F06: "10 bids" from the ladder length, not the copy (M1); a live-room answer to a mid-drop failed re-sign-in (note).
- A busy label for the sign-in retry ("Signing you in…", new copy in both languages) (A2).
- Optional: a branded type for formatted amounts (M3); load the inactive language lazily when the budget tightens (P2).
- F02c: A1, the language switch (uses `useChangeLocale`), `session.markConsented()` after `POST /me/consent`.
