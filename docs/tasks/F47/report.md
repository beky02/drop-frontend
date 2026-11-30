# F47 — report (sync 0.13.29: Me's stats, Home's Get started and its Don't show from the server)

## Review brief
- **The sync** (0ec4a518, generated only): contracts 0.13.28 → 0.13.29 from drop-backend main bc688f2, whose contracts are the same as ee72fc5's (B22e). `Me.stats`, `Me.onboarding` and `Preferences.homeChecklistHidden` are required; the patch needs consent; B22e's marks and pending are gone.
- **Its fallout** (dc82aefb): `Preferences` and `Me` literals; the marks tests pinned at 0.13.29 (`scripts/sync-contracts.test.mjs`); `implemented.test.ts`'s `$ref` case on a synthetic mark.
- **Most of B22e's reading stood from F26a** (built against the mocks):
  - Get started reads `onboarding`;
  - Me's tiles read `stats` only when present;
  - "Don't show" is one keyed patch;
  - a 403 `CONSENT_REQUIRED` goes to A1 through the app QueryClient.
- **What changed:**
  - "Don't show" hides the card only on a 200 that says `homeChecklistHidden: true` (feb7d78f). A replay's 200 without the field (a patch first sent before 0.13.29) leaves the card, and the next tap is a new action.
  - The mock counts registrations: `stats.dropsJoined` and `onboarding.dropJoined` (b1df7ee3).
  - The SMS switch's owner-approved lines, with the Amharic drafted for review (a54c76c8).
- **Tests added** (ff98d0db): the tiles pinned to `stats` (unit tests and the `me-stats` screen) and the 403's return trip.
- **Risk:** the consent path of the patch (security), and the mocks inside the schema (contract).
- **Not done:**
  - the smoke step, which waits for F44 (lane B edits `e2e/live-backend.smoke.ts`);
  - `join.sms` (not in the approval);
  - a device-only checklist flag (none existed);
  - B22g, B16b.
- **Outside the spec's owns** (in plan.md): `e2e/me.spec.ts` (the `me-stats` screen).

## Tests proven
| test | what was broken | result |
|---|---|---|
| join.test "a first join counts and ticks onboarding; its replay counts nothing; leaving … takes it back" | the mock before the counters | red (dropsJoined 0) |
| home-checklist.test "a replay's 200 without homeChecklistHidden … is not hidden" | the card going on any 200 (`isSuccess`) | red, green after feb7d78f |
| home-checklist.test "403 CONSENT_REQUIRED …" (the return trip: no error line, no Try again) | SessionGate keeping the route mounted while it redirects | red |
| me.test "drops joined and wins are `Me.stats`' own counts…" and "one win reads Win…" | the drops tile reading `wins` | red, both |
| me.test "a /me without stats …: no counts invented" | counts defaulted to 0 without `stats` | red |
| get-started.test "a drop joined: no card" | the card ignoring `dropJoined` | red |
| signup-screen.test "the SMS switch: the owner's lines …" | the old copy in auth/en.json | red |
| me/handlers.test "anything else is 403 … or the checklist either way" (review SEC1) | `homeChecklistHidden` as an opt-out | red |
| me/handlers.test "onboarding.dropJoined is stats' …" (review C2) | `hideChecklist` keeping the remembered value | red |
| home-checklist.test, the whole suite on the live build's gate (review Q2) | `PreferencesPatch.homeChecklistHidden` marked again in implemented.gen | red, 9 of 9 |
| join.test "a paid join counts too" (review Q5) | — (the counter's other path) | green |
| sync-contracts.test (the marks at 0.13.29), implemented.test (`$ref` on a synthetic mark) | — (pins of generated data) | green |

## Self-review
- **Server is right:** the card goes only on the server's 200 that says hidden; a 403 changes nothing (A1); `/me` is invalidated, never patched.
- **Money, clock, live:** untouched.
- **Idempotency:** one key per tap, kept for an unknown outcome (429, busy 503, no answer); dropped on a definite answer (a 200, a 422, a 403). A replay's 200 drops it too, so the next tap is a new action.
- **New values:** `hidden` replaces `isSuccess`; `stats` is read only in profile-card; `onboarding` only in get-started; the mock's counts only in the join handlers.
- **Async tests:** the replay test waits for the first key sent, then the tap latch; the 403 test waits for consent, then the card's return.
- **Boundaries, privacy, static export:** unchanged; the tiles are the user's own counts.
- **Copy:** the English by script from money-copy §9; the Amharic drafted, in money-copy with TODO(am-review), none in the messages; `check-i18n` OK.
- **Docs:** the plan's Files (with `e2e/me.spec.ts` outside owns) and AC→tests match.

## Automated gate (lean, HEAD b0a61ef8)
| check | result |
|---|---|
| `pnpm check` | turbo 30/30 (miniapp 1,878), root 248, i18n and generated types OK. Prettier flagged the script-edited join handlers: formatted in b0a61ef8, then `prettier --check .` and the static-export check pass |
| `pnpm build` + `pnpm size` | PASS: largest `/drop/live` 284.77, `/drop` 284.47, `/` 282.67 kB gzipped (limit 290; F43c's 284.81) |
| `pnpm build:mock` + e2e (home, me, welcome, auth, acceptance, messages, routes, session) | PASS, 278 |

## Final verify (HEAD 55f1c5db, main 786db854 merged, under the lock)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0), no flaky test |
| `pnpm check` | turbo 30/30 (miniapp 1,879), root 248, i18n, generated types, format, static export |
| size-limit | PASS, 31 entries: largest `/drop/live` 284.77, `/drop` 284.47, `/` 282.67 kB gzipped (limit 290) |
| Playwright | live 67, static 961, dev 2 |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2Me | the tiles from `stats` (7 joined, 3 wins) | `me-stats-am.png` | `me-stats-en.png` | yes: the server's counts in the two tiles, the balance tile as before |
| V2Auth (A4) | the SMS switch's approved lines | `signup-default-am.png` | `signup-default-en.png` | yes: "SMS notices" and its sub, wrapping beside the switch; the Amharic draft for review |
| V2HomeFirst | Get started from `onboarding` | the existing `home-*` screens | the existing `home-*` screens | unchanged (no code change in the card's look) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: VERSION 0.13.29; `--check` clean; `pnpm check` green | MET | 0ec4a518; `pnpm contract:sync --check` in sync; `pnpm check` in the final verify below; the marks tests pin 0.13.29 |
| 2: a test each — the tiles from `stats` (en, am, checkScreen), the checklist from `onboarding`, "Don't show" on 200, 403 and a replay; each seen failing first | MET | me.test "Me's tiles…" (4) and e2e `me-stats-{en,am}`; get-started.test; home-checklist.test (200, 403's return trip, the replay); each red under its break (Tests proven) |
| 3: the smoke step passes, or is named waiting on F44 | MET (named) | it waits for F44 (lane B owns `e2e/live-backend.smoke.ts`); when written: a fresh account 0/0/0 with the card, after its join `dropsJoined` 1 and the card gone (no join row since F36), "Don't show" and `GET /me` agreeing |
| 4: `pnpm verify` green; no BLOCKER or MAJOR | MET | the final verify below; the panel: 5 PASS, MINORs only |

## Review findings
Panel: spec-verifier, quality-reviewer, contract-keeper, design-match, security-reviewer. All PASS, no BLOCKER or MAJOR. The MINOR fixes are proven red then green and not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| SEC1 | security | MINOR | nothing pinned the mock's rule that the checklist needs consent either way | fixed in 15e33b42 (red with it as an opt-out) |
| C1 | contract-keeper | MINOR | a tiles test seeded 0 joined with 1 win (a state the contract can't give) | fixed in 8a3985c8: 1/1 for "Win"; a new account 0/0 on its own |
| C2 | contract-keeper | MINOR | the mock's `hideChecklist` kept a remembered `dropJoined` | fixed in 8a3985c8: from `stats` (red before) |
| C3 | contract-keeper | MINOR | the sample's `monthWins: 1` is fixed, wrong in an Addis month's first ~3 days (before this branch; nothing reads it) | follow-up |
| C4 | contract-keeper | MINOR | "a replay's 200 may lack homeChecklistHidden" is only in drop-backend's CHANGELOG, not openapi.yaml | follow-up: an optional wording request for drop-backend (the app already reads `=== true`) |
| S1 | spec | MINOR | the plan said `hideChecklist` sets the preference | fixed in 8a3985c8: its callers do; C5's half already held |
| S2 | spec | MINOR | scope 2's "local fallback" dropped without a note in the spec | fixed in 8a3985c8: the spec's scope 2 says why it is moot |
| Q1 | quality | MINOR | the replay test asserted before its answer landed | fixed in f8a5d457: waits for the button not busy |
| Q2 | quality | MINOR | the checklist tests ran the mock build's gate, so the live build's patch was unproven | fixed in f8a5d457: the suite runs the live gate (red, 9 of 9, with the mark back) |
| Q3 | quality | MINOR | the mock derives `dropJoined` on writes; ~8 test seeds serve `dropJoined: false` with `dropsJoined` > 0 | follow-up: derive it in `GET /me` and re-seed those tests (over 5 minutes, several files) |
| Q4 | quality | MINOR | the e2e tiles checked substrings | fixed in f8a5d457: exact values, both labels |
| Q5 | quality | MINOR | "its replay" was a second key; a paid join's count unchecked | fixed in f8a5d457: retitled; a paid join test |
| D1 | design-match | MINOR | the approved SMS sub wraps to 4 lines on A4 (fits at 360×800 in every state) | no change: the owner's copy; for the native review or the designer |

Notes:
- security: no findings beyond SEC1. The 403 changes nothing, A1 comes from the app QueryClient, the key is dropped, and nothing stale is left on return.
- quality (note): after a replay's 200 the tap seems to do nothing (the card stays, no message). The next tap hides it. The window is one deploy's; no copy was added.
- contract-keeper (note): leaving before the start takes the count back and can bring Get started back, as the contract's `dropsJoined` describes.

## Gaps
- **The smoke on drop-backend** waits for F44, so the real server's counts and consent are unproven here; the mocks follow the contract.
- **The Amharic SMS lines** are a draft (TODO(am-review) in money-copy §9) until the native review.

## What changed
- Contracts 0.13.29 (B22e): Me's `stats` and `onboarding`, the checklist's preference needing consent.
- "Don't show on Home" hides the card only on a 200 that says hidden; a pre-0.13.29 replay leaves it, and the next tap is a new action.
- The mock counts registrations like the server.
- The sign-up's SMS switch has the owner's lines, with the Amharic drafted for review.
- Tests pin the tiles, the checklist, the consent path on the live build's gate, and the mock's rules.

## Deviations from the design
None. The A4 sub is longer (the owner's approved copy); the row's layout holds.

## Contract requests
None needed. Optional (C4): ask drop-backend to say in `PATCH /me/preferences`' 200, or on `Preferences.homeChecklistHidden`, that a pre-0.13.29 replay's answer lacks the field.

## Follow-ups
- The smoke step after F44: a fresh account's 0/0/0 and the card; after its join, 1 and no card; "Don't show" with `GET /me` agreeing.
- The mock's `onboarding.dropJoined` derived in `GET /me`, with the ~8 seeds that contradict `stats` fixed (Q3).
- The sample's `monthWins` from its won drop's close (C3).
- The native review of the two Amharic SMS lines.
