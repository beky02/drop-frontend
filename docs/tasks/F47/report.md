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

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2Me | the tiles from `stats` (7 joined, 3 wins) | `me-stats-am.png` | `me-stats-en.png` | yes: the server's counts in the two tiles, the balance tile as before |
| V2Auth (A4) | the SMS switch's approved lines | `signup-default-am.png` | `signup-default-en.png` | yes: "SMS notices" and its sub, wrapping beside the switch; the Amharic draft for review |
| V2HomeFirst | Get started from `onboarding` | the existing `home-*` screens | the existing `home-*` screens | unchanged (no code change in the card's look) |
