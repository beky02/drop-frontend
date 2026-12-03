# F63 report: stay signed in between launches

## Review brief
- **Where the token lives** (`lib/session.ts`, `lib/api.ts`): outside telebirr, `localStorage["drop.refresh"]` =
  `{ refreshToken, login }` and nothing else; this tab's `sessionStorage` copy is `{ accessToken, consentRequired,
  login }` (no refresh token: a reload can't send a stale copy). Written only for a freshly issued token (a sign-in, a
  refresh's answer), removed as it's sent, restored when the answer says unused (429, 503 with Retry-After), removed on
  logout and on a refused refresh. A pre-F63 tab copy migrates (unless a kept token is already there).
- **Cross-tab safety**: every refresh runs under `navigator.locks` (`lib/api.ts`'s `browserLock`; none where missing)
  and sends only the kept token read inside the lock. A tab whose login marker isn't the kept one (someone else signed
  in on this phone) or that finds none (logged out elsewhere) signs out; it never adopts another login's token (F02e).
- **The launch** (no copy in this tab, a kept token): offline → nothing sent, the offline sign-in error, Try again
  refreshes; online → one refresh: signed in (the same login, a new identity), or a 401 / no answer → signed out with
  the token gone; 429/503 → kept, Try again.
- **Inside telebirr** nothing is kept; the mock build's session follows the tab's outside-telebirr preset (phase 1).
- **Outside owns** (plan D8): the lint exception for `lib/api.ts` (`packages/config/eslint.mjs`) and two READMEs; the
  browser mock honours a refresh token from an earlier page load (`earlierPages`, browser only); `src/test/app.ts`'s
  `bootApp` takes `keep` and `lock`.
- **The smoke**: `appSession` reads the kept token; a new step proves a second page stays signed in after one refresh
  (not run yet: the PM's hold for drop-backend's migration).
- **Risk**: security (token reach, reuse, logout), F02e identity, the launch flow. Decisions for the PM: D1 (the
  owner's trade-off), D5 (offline), D7 (other tabs sign out at their next refresh).

## Tests proven
| test | what was broken | result |
|---|---|---|
| `session.test.ts` F63 block (11 tests: kept shape, launch refresh, 401, offline + Try again, rotation, two tabs, reload, another login, logout, nothing else in localStorage, telebirr keeps nothing) | main's session (nothing kept) | red, 8 (the 401, logout and telebirr ones hold on main by construction: no kept token) |
| "two tabs refreshing at once: … each refresh token sent once" | a tab sends its own in-memory token instead of the kept one | red |
| "another login on this phone … signs out at its next refresh, never adopts it" | the login check removed | red |
| e2e `auth-stay.spec.ts` "a new page … signed in after one refresh, with no SMS code" | the mock build's session kept nothing (before the preset fix) | red |

## Automated gate (lean)
| check | result |
|---|---|
| `pnpm check` | PASS |
| `pnpm build` + `pnpm size` | PASS: the largest route 286.94 kB gzipped (limit 290; +0.7 kB) |
| `pnpm build:mock` + e2e (auth-stay, session, auth, welcome, me, connection-room, acceptance, smoke) | PASS, 212 |
| `pnpm contract:sync --check` | drift: drop-backend main has 0.13.35 (B31); F63 needs nothing from it, a sync is its own task |
