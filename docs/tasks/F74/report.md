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
