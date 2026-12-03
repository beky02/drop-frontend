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

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 a new page signed in after one refresh, no SMS; logout → signed out; a 401 → signed out, token gone | MET | `e2e/auth-stay.spec.ts` (Home signed in after one `POST /auth/refresh 200`, no `/auth/otp`; logout; the refused refresh sent and the token gone) |
| 2 rotation; two tabs never reuse a token; nothing else in localStorage; logout clears it | MET (D3, D4 readings for the PM) | `session.test.ts` F63 block (19 tests) |
| 3 the smoke: a new page in the same context stays signed in | MET | the smoke's F63 step on drop-backend, 41/41 |
| 4 verify green, no BLOCKER/MAJOR | MET | the final gate (exit 0); Q1 and Q2 (MAJOR) fixed in ee907b5f |

## Review findings
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality (contract C1) | MAJOR | a null or refusing localStorage dropped the copy's refresh token: signed out at the first 401 | fixed in ee907b5f: kept only when the write worked; red first |
| Q2 | quality | MAJOR | the smoke's F12e rival page left its kept token in the context; the run account's page would sign in as the rival | fixed in ee907b5f: `signedIn` seeds the copy and the kept token together per tab |
| SEC1 | security (lead) | MINOR | a live build's telebirr sign-in (phase 2) treated as kept: signed out at its first 401, lost on reload; a bridge sign-in could inherit a phone login | fixed in ee907b5f: `adopt` takes an explicit keep, the bridge's is none; red first |
| SEC2 | security | MINOR | without Web Locks tabs could still send one token twice; the pre-F63 migration ran outside the lock | fixed in ee907b5f: no lock, nothing kept; no migration (a pre-F63 copy stays in its tab); red first |
| SEC3 | security | MINOR | `signIn` and a refresh's answer can race across tabs | partly fixed in ee907b5f (an answer arriving after someone signed in is revoked, never written over their token); `signIn` under the lock: follow-up |
| SEC4 | security | MINOR | the lint exception covered all of `api.ts` | fixed in ee907b5f: one disabled line |
| C2 | contract | MINOR | Try again after a launch's 429/503 ignores Retry-After | follow-up (the token is safe: each early retry is answered "not used") |
| C3 | contract | MINOR | no tests for 429/503 or a lost answer at launch, or a 429 after a 401 | fixed in ee907b5f: three tests (the restore's red shown) |
| C4 | contract | MINOR | another login in the slot: this tab's token left alive | fixed in ee907b5f: revoked; the test asserts it |
| C5 | contract | MINOR | the browser mock can't know an earlier page's used tokens | noted in the handler's comment |
| C6 | contract (security, quality notes) | MINOR | start reads the slot outside the lock during another tab's refresh | fixed in ee907b5f: one wait on the lock before reading the tab as signed out |
| Q3/Q4 | quality | MINOR | the reload test couldn't catch a stale send; the two-tabs test not exact | fixed in ee907b5f |
| Q5/S6 | quality, spec | MINOR | auth-stay: Home not checked; the 401 test didn't check the refresh was sent | fixed in ee907b5f |
| Q6 | quality | MINOR | `restore`'s comment on the wrong function | fixed (rewritten) |
| Q7 | quality | MINOR | the mock preset key repeated in `api.ts` | follow-up (a constants module both import) |
| Q8 | quality (spec S3) | MINOR | `e2e/session.spec.ts`'s title wrong for phase 1 | fixed: it says inside telebirr; phase 1 is auth-stay's |
| S1 | spec | MINOR | D4's reading of AC 2 not listed for the PM | fixed: plan "For the PM" |
| S2 | spec | MINOR | files outside owns | owns extended |
| S4 | spec | MINOR | README's F63 row | the PM's table (lane mode) |
| S5 | spec | MINOR | report sections; a red for the logout test | fixed: this report; the logout test asserts this tab's own request |
| S7 | spec | MINOR | TDD §2.1 not cited | fixed in plan D1 |

Notes: `navigator.locks.request` has no timeout (a suspended tab holding it would stall others' refreshes); Safari's
ITP may cap script storage at 7 days; F02e — a reload whose copy's login isn't the kept one launch-refreshes as the kept
login (a new identity, never mixed). None changed here.

## Final gate
`pnpm verify` on 60367b50 (main 3fb03ffd merged: board docs only), under `final-verify.lock`, 12 GB free: **exit 0** on
the second attempt. Vitest: core-ts 179, telebirr 15, config 59, i18n 37, api 1736, live 240, practice 137, ui 492,
miniapp 1991, scripts 385. Playwright: live 100, static 996, dev 2 passed, no flakes. Size: the largest route 286.99 kB
gzipped (limit 290). The first attempt stopped in `pnpm check` on four `@drop/ui` tests timing out at 5–8 s (load 36,
eight test runs on the machine); `packages/ui` alone passes 492/492, and F63 doesn't touch it.

## Real-backend smoke
`caffeinate -i pnpm smoke` under `smoke.lock` on the merged build (60367b50 + docs), two dev admin tokens, `make
seed-drop` + a 36-minute drop, drop-backend after its migration 0024: **41 passed (6.6 min), none skipped**, the new
step among them ("F63: a new page in the same browser stays signed in — one silent POST /auth/refresh, no SMS code":
`POST /v1/auth/refresh 200` only, the run's tokens rotated), and every step after it on the rotated tokens.

## What changed
- Phase 1 stays signed in between launches: the refresh token kept in `localStorage` with a login marker, one silent
  refresh at a launch with no session in its tab.
- Tabs never send a refresh token twice (one lock, the kept token read inside it); another login on the phone signs a
  tab out, never mixes accounts.
- Kept only where it's safe: outside telebirr, with Web Locks, when the storage takes it; otherwise as before F63.
- The mock build follows its outside-telebirr preset; the browser mock honours a token from an earlier page load; the
  smoke seeds the kept shape and proves the second page.

## Deviations from the design
None (no screen changed).

## Follow-ups
- C2: Try again after a launch's 429/503 should wait for Retry-After.
- Q7: one constant for the mock's telebirr preset key (`lib/mocks.ts` and `lib/api.ts`).
- SEC3: `signIn` and `clear` writing the kept slot under the lock.
- D7: other tabs signed out at once on logout (a storage event), not at their next refresh.
- The contract sync to 0.13.35 (B31) on drop-backend main: its own task.

## Gaps
- Not re-reviewed (MAJOR/MINOR fixes): ee907b5f.
- The kept token's behaviour inside a real telebirr WebView (phase 2) and on a phone without Web Locks is reasoned and
  unit-tested, not tried on a device.

## Contract requests
None.

