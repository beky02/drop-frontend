# F63 plan: stay signed in between launches

Auto-approved (chain mode, `/task F63 auto`; the PM, 3 Dec 2026, after F60 was superseded).

## Understanding
The owner, 3 Dec 2026: "Stay signed in" in phase 1. Today the session lives in `sessionStorage`, so it ends when the
app or tab closes and a returning player needs a new SMS code to join or bid. drop-backend's refresh token is built
for this (30 days sliding, 90 days at most). F63 keeps only the refresh token on the phone (`localStorage`, one key),
refreshes once, silently, at a launch that finds no session in this tab, and keeps every rule the session already has:
a refresh token is sent once and never again, the identity hand-over (F02e), and logout revoking it.

## Doc conflicts and decisions
- **D1, where the token lives.** "Never localStorage" was F02b's plan-gate decision (F02a's security review), written
  into `session.ts`, `lib/README.md`, the lint config and `e2e/session.spec.ts`; no ADR, CLAUDE.md or design-spec rule
  says so. TDD §2.1 ("an httpOnly cookie where the WebView supports it, otherwise in memory"; a 7-day refresh token)
  describes the telebirr flow, where F63 keeps nothing (D6); a static export can't set an httpOnly cookie. The owner's "Stay signed in" (3 Dec 2026), with the
  spec's security note (any script on the origin can read `localStorage`; the CSP allows only `'self'` and hashed
  inline scripts; a shared phone stays signed in until Log out), reverses it for the refresh token only. Named for the
  PM as the owner's explicit trade-off.
- **D2, the refresh token lives in one place** (the lead): `localStorage` `drop.refresh` = `{ refreshToken, login }`.
  This tab's `sessionStorage` copy keeps `{ accessToken, consentRequired, login }` and no refresh token: a reloaded tab
  can't send a stale copy (drop-backend's reuse rule is strict: a reused token revokes every token of that login).
  Without a kept place (inside telebirr, D6) the session is stored as today.
- **D3, a login marker** (the lead; F02e): a random id made at each sign-in, kept with the token and through its
  rotations. A tab whose login isn't the kept one (someone else signed in on this phone in another tab), or that finds
  no kept token (logged out elsewhere), signs out at its next refresh; it never adopts another login's token. AC 2's
  "nothing else" reads as: the token and this random marker, never an access token, a phone or anything from `/me`.
- **D4, one refresh at a time across tabs:** every refresh (at launch, after a 401) runs under `navigator.locks`
  (Chrome 69+, Safari 15.4+; where it's missing it runs as today, one tab) and sends only the kept token read inside the
  lock, removed as it's sent (spent), restored if the answer says it wasn't used (429, 503 with Retry-After), replaced by
  the answer's (rotation). Each refresh token is sent once: AC 2's "two tabs refreshing at once send one refresh" reads
  as that (the access token isn't shared between tabs).
- **D5, at launch** (no usable copy in this tab, a kept token): offline (`navigator.onLine === false`) sends nothing and
  shows the sign-in error's offline state with Try again (the token kept); online, `signing-in` and one refresh: signed
  in (the same login, a new identity for the app, F02e), or a 401 → the token removed, signed out (no error screen); no
  answer → the token spent and removed (the contract: may have used it), signed out; 429/503 → kept, the sign-in error
  with Try again, which refreshes again. Public pages wait through `signing-in` as they do for telebirr today.
- **D6, telebirr (phase 2):** nothing is kept on the bridge path (a kept token could be another telebirr account's).
- **D7, logout:** this tab revokes and removes the kept token, which ends the whole login (any copy); other tabs sign out
  at their next refresh (no kept token). Signing them out at once (a storage event) is a follow-up.
- **D8, outside owns** (the lead, named for the PM): `packages/config/eslint.mjs` (its localStorage rule: an exception
  for `lib/session.ts` and `lib/api.ts`), `apps/miniapp/src/lib/README.md`, `e2e/session.spec.ts` (its "never
  localStorage" test), and the mock's `POST /auth/refresh` (`packages/api/src/mocks/areas/auth/handlers.ts`: a new
  page's fresh mock answers 401 to a kept token, so AC 1 can't pass without it).
- **D9, the smoke** (AC 3) waited for the PM's go (drop-backend's migration window, 3 Dec), released at 14:29Z.
- **D10, at the review** (security SEC1/SEC2, quality Q1, contract C1): "kept" is a property of the session — its
  login, set only when the kept write worked (a full or null `localStorage` leaves the session in the tab, as before
  F63), only for a phone sign-in or a launch (a telebirr session never), and only where `navigator.locks` exists (no
  lock: nothing kept). A pre-F63 tab copy restores in its tab rather than migrating. The mock build's session follows
  the tab's outside-telebirr preset (phase 1), and the browser mock honours a token from an earlier page load.
- **For the PM:** D1 (the owner's trade-off), D3 (AC 2's "nothing else" includes the random login marker), D4 (AC 2's
  "one refresh" read as "each token sent once": a second tab sends the rotated one; the access token isn't shared), D5
  (offline / no answer at launch), D7 (other tabs sign out at their next refresh).

## Design
- `lib/session.ts`: `SessionOptions.keep?: () => Storage | undefined` (where the refresh token is kept, unused inside
  telebirr) and `lock?: <T>(run: () => Promise<T>) => Promise<T>`; `KEPT_STORAGE_KEY = "drop.refresh"`; the login
  marker; `write` split into this tab's copy and the kept token (set only for a freshly issued token, never from a
  restored copy or a consent change); `refresh()` and a new `launchRefresh()` under the lock, reading the kept token
  there; `start()` and `retry()` run the launch refresh outside telebirr.
- `lib/api.ts`: `keep = () => window.localStorage` and `lock` from `navigator.locks` when present.
- No contract change: `POST /auth/refresh` and `POST /auth/logout` as they are (0.13.34).

## Screens and states
None new: a returning user sees Home signed in instead of signed out. The sign-in error at launch is today's.

## Files
- `apps/miniapp/src/lib/session.ts`, `session.test.ts`: the kept token, the lock, the launch refresh.
- `apps/miniapp/src/lib/api.ts`: `localStorage` and `navigator.locks` wired in; the mock build's session follows the
  outside-telebirr preset.
- `apps/miniapp/src/test/app.ts`: `bootApp` takes `keep` and `lock` (none by default: no test keeps by accident).
- `packages/api/src/mocks/{index,respond,browser}.ts`, `areas/auth/handlers.ts`, `areas/areas.test.ts`: the browser
  mock's `earlierPages`.
- `packages/config/eslint.mjs` + `README.md`, `apps/miniapp/src/lib/README.md`: the "never localStorage" rule's
  wording; one disabled line in `api.ts`.
- `e2e/session.spec.ts`: its title (inside telebirr).
- `e2e/auth-stay.spec.ts` (new): AC 1 in the mock build.
- `e2e/live-backend.smoke.ts`: AC 3, one step.
- `docs/tasks/F63/**`.

## Acceptance criteria → tests
| AC | test | how |
|---|---|---|
| 1 | `e2e/auth-stay.spec.ts` "a new page in the same browser is signed in after one refresh, no SMS code" | phone login, close, a new page: Home signed in, `POST /auth/refresh` once, no `/auth/otp` |
| 1 | the same, "Log out → a new page is signed out"; "a refresh answered 401 → signed out, the kept token gone" | `localStorage` and the requests |
| 2 | `session.test.ts` "rotation replaces the kept token"; "two tabs at once: each refresh token sent once"; "only the refresh token ever goes to localStorage"; "logout removes it"; "a launch with a kept token: one refresh, signed in; a 401: removed, signed out"; "a restored tab never overwrites a newer kept token" | two sessions over one shared `localStorage` and one lock |
| 3 | `e2e/live-backend.smoke.ts` after sign-up: a new page in the same context is signed in (one refresh) | on drop-backend |
| 4 | the gate and the panel (security lead, quality, spec, contract-keeper) | |

## Risks
- **Security:** the token's reach (D1); reuse revoking the session (D3, tests); logout (D6). Lead reviewer: security.
- **Identity (F02e):** the launch refresh adopts as a new identity, like a sign-in.
- **Phase 2:** untouched (D5).
- **Bundle:** a few hundred bytes.

## Out of scope
drop-backend's lifetimes; "remember this device" or a PIN; the contract sync to 0.13.35 (drop-backend main has B31's;
its own task).

## Sub-tasks
None.
