# F74 report: F12i's minors outside the live client

## Review brief
- **Session** (`apps/miniapp/src/lib/session.ts`): SEC-M1 — a sign-in from a tab with no session ends another tab's kept
  login (its kept refresh token revoked with `POST /auth/logout`, its tabs told on the channel), under the lock (plan
  D1, the PM's preference; changes F63 D3's pinned behaviour on purpose). SEC-M2 — `restore()` refuses a login another
  tab logged out of while this page lived. SEC-M3 — the lost-answer resend's 28 s bound is checked again after its
  wait. Q6 — `signOut`'s local renamed. Q5 — SEC4's test title.
- **Release check** (`scripts/api-mode.mjs`): SEC-M4 — `isThisMachine(hostname)`; a release build refuses an `https:`
  base on this machine however spelt.
- **Tests only:** N1 (`pay-tap.test.ts`, the 400 ms cap), Q7 (`src/test/long-timers.ts` + its one self-test; the two auth
  tests import it), Q4 (the e2e read the app's session keys: `connection-room.spec.ts`, every literal in the smoke).
- **Waiting for F75b to merge** (its files): N2, N4/Q2 (`detail-sheet-back.test.tsx`), N3 (`wallet.ts`'s comment).
- **Risk:** security (D1 ends another login on this phone; D4 only refuses more). No money logic changes.
- Size: `/drop` 289.46 kB (main 289.41).

## Tests proven
| test | proof |
|---|---|
| session.test "a sign-in from a tab with no session ends the kept login…" (SEC-M1) | red on main: no `/auth/logout`, the other tab stayed signed in |
| session.test "a reload refuses a login another tab logged out of…" (SEC-M2) | red on main: adopted (first written green: the first tab cleared the slot; strengthened with a re-kept token, as SEC-N2's test) |
| session.test "a resend whose wait ran past the 28 s bound isn't sent" (SEC-M3) | red on main: 3 sends |
| api-mode.test "a release build refuses every spelling of this machine" (SEC-M4) | red on main (`https://localhost` passed) |
| pay-tap.test "never more than the window, even if the clock reads earlier than the tap" (N1) | red with the cap removed |
| long-timers.test "sees a TanStack retry's sleep…" (Q7) | red with the cache-collection filter removed |
| session.test (rewritten) "another login's sign-in from a tab with no session ends the kept login's tabs…" | the old "stays signed in" assertion, replaced by D1's rule |

## Automated gate (on battery: lean)
| check | result | command |
|---|---|---|
| unit, lint, typecheck, i18n, contract types, prettier | PASS: 30/30 | `pnpm check` |
| live build | PASS | `pnpm build` |
| size-limit | PASS: `/drop` 289.46, `/` 288.24, `/drop/live` 286.71 kB | `pnpm size` |
| e2e (connection-room, auth), smoke, final verify | waiting for AC (battery 29%) | |

## Review findings (quality, spec and security, on c92ec5fa)
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MINOR | literal `"drop.session"` also in `e2e/live-build.spec.ts:73`, `e2e/pages.lowend.ts:133-134`, `e2e/session.spec.ts:103,158` (on main too) | to fix on AC (outside `owns`: listed in the plan then) |
| Q2 | quality | MINOR | three "this machine" lists in api-mode.mjs; `resolveApiBase`'s doc still says "https: anywhere"; `isThisMachine` exported but untested directly | to fix on AC (docs, and test or unexport it) |
| Q3 | quality | MINOR | SEC-M4's test title says "https or not" (all https); nothing pins that a non-release build still takes `https://localhost` | to fix on AC (title, and a `release: false` case) |
| Q4 | quality | MINOR | `keptHere` names another tab's login; two ternaries for one decision; `signIn`'s doc lacks the no-session case | to fix on AC |
| Q5 | quality | MINOR | the rewritten F70 test repeats SEC-M1's "ended" assertions | to fix on AC (trim it to its own log out) |
| SEC1 | security | MINOR | the first lost-answer retry isn't bound-checked on the monotonic clock either (a late abort or `online` timer can send it past 28 s; fails closed) | to fix on AC: the bound before that `refreshOnce`, a test like SEC-M3's |
| SEC2 | security | MINOR | `performance.now()` may not advance while a phone sleeps: a resend after deep sleep can pass the bound | to fix on AC: also bound by `Date.now()` from the first send |
| SEC3 | security | MINOR | release check still passes `[::ffff:0:0]`, `[::7f00:1]`, hosts aliases (`ip6-localhost`, `localhost.localdomain`) and DNS names to loopback (`127.0.0.1.nip.io` allowed by the test) | to fix on AC: the two literals and the common aliases; the comment to say "any literal address" (DNS can't be checked at build) |
| S1 | quality (spec) | MINOR | AC3 (verify, smoke) not run; N2, N4/Q2, N3 wait for F75b | open by design: on AC, then a short money/spec look at that diff |

Security notes: SEC-M1's races checked sound (every kept-slot write is under the lock; the new login's token is never
the one revoked; telebirr untouched); an empty kept slot at that moment revokes nothing, as before F74. D1 also ends
the same person's other tabs when they sign in again from a tab with no session after an offline launch (F63 D5): the
rule's intent (one login kept per phone).
