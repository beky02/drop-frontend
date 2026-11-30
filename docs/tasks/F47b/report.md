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
| me/handlers.test monthWins "30 Nov 22:00 UTC, already 1 Dec in Addis…" and "the win closed at 22:52 UTC on 30 Nov…" (reviews S1, C2, Q2) | `addisMonth` without the +3 h (the UTC month) | red, both |
| me/handlers.test "GET /me's onboarding.checklistHidden is the preference at the answer…" (review C3) | the stored copy served | red |
| smoke B, alone, after review Q1 (the card's absence after the page's own GET /me and the network settling) | a live build showing Get started only when `dropJoined` | red: the card shown to the joined account |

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

## Final verify (HEAD 093bbf86, main 22fa88a0 merged, under the lock)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0), no flaky test |
| `pnpm check` | turbo 30/30 (miniapp 1,884), root 251, i18n, generated types, format, static export |
| size-limit | PASS: largest `/drop/live` 284.77, `/drop` 284.47 kB gzipped (limit 290) |
| Playwright | live 67, static 963, dev 2 |
| the smoke on drop-backend (after the review fixes) | PASS: 27 passed, 2 admin-token skips |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: the steps pass on drop-backend, each seen failing first | MET | the full smoke green (27 passed, 2 admin-token skips) with the three steps' lines; A, B and C each red alone on a build with its own break (Tests proven) |
| 2: `pnpm verify` green; no BLOCKER or MAJOR | MET | the final verify below; the panel: spec, contract-keeper, security PASS; quality FAIL with 2 MAJORs, both fixed and proven red (Q1, Q2) |
| (Q3, C3) | MET | me/handlers.test, each red before |

## Review findings
Panel: spec-verifier, quality-reviewer, contract-keeper, security-reviewer. Spec, contract-keeper and security PASS; quality FAIL on two MAJORs, both fixed below. The fixes are proven red then green and not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | step B's "Get started gone" could pass before the page's GET /me answered (Your drops comes from GET /me/drops) | fixed in 60819528: waits for the page's own GET /me (200) and the network to settle; red with the card's rule inverted |
| Q2 | quality (spec S1, contract C2 the same) | MAJOR | no monthWins case told the Addis month from the UTC month | fixed in 5329712e: two instants in the 21:00–24:00 UTC window; red without the +3 h |
| SEC1 | security | MINOR | step C claimed the consent the account gave but never checked it | fixed in 5329712e: the sign-up's session owes none; GET /me's consentVersion is the run's current one |
| C3 | contract-keeper | MINOR | GET /me served a stored `checklistHidden` that can differ from the preference | fixed in 5329712e: served from the preference (red before); the seeds set the preference |
| S2 | spec | MINOR | the spec's size still said S | fixed in 5329712e: M (~1.5 h) |
| S3 | spec | MINOR | no self-review section | fixed in 5329712e |
| Q3 | quality | MINOR | `codeFor`'s doc sat on `SinkMessage`, and was stale | fixed in 60819528 |
| Q4 | quality | MINOR | the smoke found Me's tiles by a style class | fixed in 60819528: by role and the tiles' copy |
| Q5 | quality | MINOR | step B skipped (not failed) without F27c | fixed in 60819528: fails, as F30d does |
| Q6 | quality | MINOR | step C before F27c could skip every live step on its own failure; its sign-up copies F31b's | moved last in 60819528; one sign-up helper with F31b's: follow-up (outside the steps) |
| Q8 | quality | MINOR | a test title claimed an order it doesn't check | fixed in 60819528: "a first visit shows Get started" |
| C1 | contract-keeper | MINOR | a win the mock closes itself (closeDrop) doesn't move `stats.wins`/`monthWins` | follow-up: `mocks/areas/drops` is outside the owns |
| C4 | contract-keeper | MINOR | contracts drift to 0.13.30 (B23c) | not this branch: lane B's F50 (the PM) |
| C5 | contract-keeper | MINOR | a test may still serve a /me without stats or onboarding | no change: the app's own guard for an older API |
| Q7 | quality | MINOR | `StoredMe` still stores `onboarding.dropJoined`, now never served | follow-up: drop it from the stored type and the seeds |
| Q9 | quality | MINOR | the Addis offset is in two mock helpers | follow-up: one helper in `mocks/areas/sample.ts` (public/ is outside the owns) |

Notes:
- security: no token, code or full number in the smoke's logs; the sink is only read, never cleared; codes are taken only for the run's own numbers.
- security (a note for lane A's backlog): `e2e/pages.lowend.ts` has its own sink reader, which may share the full-sink bug F47b fixed in the smoke.

## Gaps
- **The 403 `CONSENT_REQUIRED` on the real server:** it needs a rules-version bump on drop-backend; proven in the mocks (F47's tests, SEC1).
- **The admin-token steps** (a cancelled drop; the seed winner's claim) skip without `SMOKE_ADMIN_TOKENS`, as before F47b.

## What changed
- The real-backend smoke proves 0.13.29 on drop-backend: a fresh account's stats and Get started, Me's tile after a join, and "Don't show" with the server agreeing.
- The smoke reads SMS codes by the sink's window, so a full sink (it keeps 200) no longer hides every new code.
- The mock serves `onboarding` from the server's own values (the count and the preference), and the sample's `monthWins` by the Addis month.

## Deviations from the design
None (no UI change).

## Contract requests
None.

## Follow-ups
- One API sign-up helper shared by step C and F31b's rival (Q6).
- `e2e/pages.lowend.ts`'s SMS sink reader: the same full-sink fix, if it marks by count.
- The mock's own drop closes counting a new win in `stats` (C1, `mocks/areas/drops`).
- `StoredMe` without `onboarding.dropJoined` (Q7); one Addis-offset helper in the mocks (Q9).
