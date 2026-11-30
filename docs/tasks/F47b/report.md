# F47b — report (the real-backend smoke for 0.13.29; F47's mock follow-ups)

## Review brief
- **The smoke** (`e2e/live-backend.smoke.ts`, 5e66a3ef): three steps on drop-backend (`DEV_TLS=1`, `make seed-drop`, fresh numbers, `DROP_PORT_BASE=4173`):
  - (A) a fresh account: `GET /me` has stats 0/0/0 and onboarding false/false; Home shows Get started; Me's tiles read 0 and 0;
  - (C) "Don't show" on a second fresh account, signed up by API: the PATCH with a v4 key, the server's 200 with the preference true, the card gone, `GET /me` agreeing;
  - (B) after the app's join (F27c), before F12e's: `dropsJoined` 1, `onboarding.dropJoined`, Me's tile 1, no Get started.
- **The SMS sink** (5af82ed2): it keeps its last 200 messages. The smoke marked "since" by a count, so once the sink was full it never found a new code. The shared helpers now find the old window again in the new list. This is smoke code outside "the steps only", and the smoke can't run without it.
- **The mock** (e24d3104):
  - `GET /me` works out `onboarding.dropJoined` from `stats.dropsJoined` as it answers (Q3);
  - the sample's `wins` and `monthWins` come from its won results, `monthWins` by the Addis month (C3);
  - Home's first-visit seeds (three test files, `e2e/home.spec.ts`) say `dropsJoined` 0.
- **Spec changes at the plan (the lead):** the owns narrowed to `mocks/areas/{me,join}` (lane B's F48 owns `auth`); the seed files added; size M.
- **Risk:** the consent path on the real server (security); the mock's `GET /me` against 0.13.29 (contract).
- **Not done:** the 403 `CONSENT_REQUIRED` on the real server (it needs a rules-version bump; proven in the mocks, F47 SEC1).

## Tests proven
| test | what was broken | result |
|---|---|---|
| me/handlers.test "GET /me's onboarding.dropJoined is `stats.dropsJoined` > 0 at the answer…" (Q3) | the mock before: the stored value served | red |
| me/handlers.test "the sample's monthWins (review C3): early in the month…" and "just past midnight in Addis on the 1st" | the fixed `monthWins: 1` | red, both |
| smoke "F47b: a fresh account…" (A), alone | a live build showing Get started only when `dropJoined` | red: no Get started for the fresh account |
| smoke "F47b: after its join…" (B), alone | a live build whose drops tile reads `wins` | red: "0" where the server says 1 |
| smoke "F47b: Don't show on Home…" (C), alone | a live build sending `homeChecklistHidden: false` | red: the server's answer false. (A build with `hidden` never true still passed: `/me`'s refetch hides the card too.) |
| the smoke's sign-up steps on a full SMS sink | the count-based "since" (before 5af82ed2) | red: "no code reached the SMS sink"; green after |

## Self-review
- **Server is right, money, clock, idempotency:** no app code changed. The smoke reads the server's own answers (GET /me, the PATCH's 200), and the patch carries a v4 key.
- **New values:** `onboarding.dropJoined` and `checklistHidden` are served by the mock from `stats` and the preference; `monthWins` from the won results by the Addis month. Each is read only where it was before.
- **Async tests:** each smoke step waits for the server's answer or the page's own list before asserting an absence (B waits for Your drops, C for the PATCH's answer).
- **Boundaries, privacy:** no phone number, token or code in the smoke's logs (fixed strings; the sink's failure names only the last 3 digits).
- **Docs:** the plan's Files (with the sink helpers outside "the steps only") and AC→tests match.

## Automated gate (lean, HEAD 5af82ed2 + the report)
| check | result |
|---|---|
| the smoke on drop-backend (`DEV_TLS=1`, `make seed-drop`, `DROP_PORT_BASE=4173`, on a full SMS sink) | PASS: 27 passed, 2 skipped (the admin-token steps: `SMOKE_ADMIN_TOKENS` unset); the three F47b steps' lines printed |
| `pnpm check` | turbo 30/30 (api 1,700, live 237, miniapp 1,879), root 251, i18n, generated types, format, static export |
| `pnpm build` + `pnpm size` | PASS: largest `/drop/live` 284.77 kB gzipped (unchanged; limit 290) |
| `pnpm build:mock` + e2e (home, me, acceptance) | PASS, 90 |
