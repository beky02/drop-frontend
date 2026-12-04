# F72 report: F12h's minors and the small leftovers

## Review brief
- **Session** (`apps/miniapp/src/lib/session.ts`; security leads):
  - **SEC-N1:** a `signIn` that replaces a kept login posts `{type:"logout", login}` for it.
  - **SEC-N2:** the logins a logout message named are remembered for the page's life, and `launchRefresh` refuses one.
    Nothing is sent and the slot is left.
  - **C2:** after a lost answer, a resend starts only while `now − firstSent + wait < 28 s`. SEC4's test title now says
    what it proves.
  - **Q3:** the storage keys move to `lib/session-keys.ts` (no imports), which the smoke and `auth-stay.spec.ts`
    import too.
- **Money:**
  - **m2:** the tap latch counts on `performance.now()`, capped at 400 ms (`features/join/pay-tap.ts`).
  - **MN1:** the wallet's comment (`packages/api/src/queries/wallet.ts`).
  - **MN2:** already pinned by F66a's double-tap test, re-proven red.
- **Q2 found a real gap in F58's fix:** a JOIN_CLOSED landing during ✕'s Back sent a second Back. The guard read the Pay
  tap's stale `closing`. Fixed with a `closingNow` ref synced after each commit (`features/drop/drop-detail.tsx`).
- **UI:** the legal line's "·" gets `mx-s-2`, so Terms' and Privacy's 48 px boxes no longer overlap
  (`auth/components/legal-line.tsx`). An e2e box check runs on every Welcome, log-in and sign-up state.
- **Release check:** `scripts/api-mode.mjs`'s loopback pattern now catches 127/8, 0.0.0.0, `[::1]` and its long
  forms, `[::ffff:127…]`, any case, a trailing dot, and any path.
- **Test hygiene:** Q1 (the sign-in tests' watcher skips only TanStack's cache collection), Q4 (the smoke's order
  check sees every step), Q5 (M1's test waits from `YOU_WAIT_MS`), C1 (e2e (j) answers the room).
- **Out:** m1 (F62); lane A's files (`lib/live.tsx` only imported); `signup-consent-am` (not one line: plan D10).
- **Smoke: relevant** (the session). It runs on AC with the final verify, at the PM's word.

## Automated gate
| check | command | result |
|---|---|---|
| lean gate | `pnpm check`, build, size, mock build, e2e auth, auth-stay, legal, session, back, detail, me; api-calls (j) Home | **PASS**: check 30/30; e2e 222 passed + (j) Home, none flaky; `/welcome` 271.46, `/login` 271.67, `/signup` 272.86, `/drop` 288.17, `/drop/live` 288.97 kB (limit 290) |
| final verify | `pnpm verify` (main 028b91f4, unchanged since the branch) | **PASS** (12:53–13:02, on AC): 30/30 turbo tasks; unit miniapp 2,141; e2e 1,038 + 106 + 2 passed, none flaky; `/drop/live` 288.97 kB |
| smoke | `DROP_PORT_BASE=4173 caffeinate -i pnpm smoke` (both seeds, two admins, AC) | **PASS** (13:02–13:09): 42 passed, 1 skipped (F32b: no seeded winner on `/winners`, the known dev-data case); F63 ✓, F68 ✓. Seeds left: DR-G5S5Q (moved by F54's step to 10:52:41 UTC, 13:52 EAT); DR-JWB3H cancelled by F12e's step |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | tests PASS | `session.test.ts` "a sign-in that replaces a kept login signs that login's other tabs out at once (review SEC-N1)", "a tab still waiting for the lock refuses a login logged out meanwhile (review SEC-N2)", "a busy 503 on the retry is resent only while it can reach the server's 30 s window (F72, review C2)"; `pay-tap.test.ts` (4); MN2 `detail-sheet-back.test.tsx` "a double-tapped Pay…"; `api-mode.test.mjs` (9 spellings refused, 4 look-alikes pass); e2e `auth.spec.ts` `legalLinksApart` on every Welcome, log-in and sign-up state |
| 2 | PASS | every existing test green (the lean gate, the final verify) |
| 3 | PASS except the panel | `checkScreen()` on Welcome, log in, sign up (en, am) in auth.spec; the smoke passed; `pnpm verify` green. **The review panel didn't run**: the owner stopped implementation after the verify and smoke to manage the weekly limit (4 Dec), and asked for the merge once the smoke passed |

## Tests proven
| test | what was broken | result |
|---|---|---|
| SEC-N1 | before the post | red (the other tab still signed in) |
| SEC-N2 | before the `loggedOut` set | red (the waiting tab signed in) |
| C2 | before the bound | red (4 sends, not 3) |
| `pay-tap.test.ts` "a wall clock moved back…", "the window passes on the monotonic clock" | before `performance.now()` | red, 2 |
| `detail-sheet-back.test.tsx` "a JOIN_CLOSED landing after ✕…" (Q2) | before `closingNow` (the stale closure) | red (two Backs) |
| MN2: "a double-tapped Pay…" | `balanceSantim={balance}` (no held balance) | red |
| e2e `legalLinksApart` | before the "·"'s margin | red, 4 (Terms' box ended ~5 px past Privacy's start, en and am) |
| `api-mode.test.mjs` the 9 spellings | before the wider pattern | red, 9 |
| Q1 "longTimers itself…" (both files) | before narrowing the skip | red, 2 |
| Q4 the order check | a backtick step appended after F47b | red |
| Q5 M1's test with derived waits | F57's M1 marks removed | red |
| "another login's tab stays signed in" (F70) | — | changed: its "someone else" tab now signs in fresh (a tab that had run the first login and signs someone else in now ends that login's tabs: SEC-N1) |

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2Auth (A1, A2, A4) | every `auth-*`, `login-*`, `signup-*` state | `e2e/screenshots/*-am.png` | `*-en.png` | the legal line with 6 px more each side of the "·" (no target overlap); otherwise unchanged |

## Review findings
None: **the panel (security lead, money, quality, spec, design-match) didn't run** (the owner, 4 Dec: stop after the
final verify and smoke for the weekly limit; merge once the smoke passed). Every change was proven red then green; none
of it has had a review pass. The next combined re-review (§1) should cover F72's rows.

## Gaps
- Disk: 8.8 GB free during the gate (lane A building; the cache prune refused while it built).

## Follow-ups
- **F72's review pass** (security lead, money, quality, spec, design-match), not run: for the next combined re-review.
- `signup-consent-am` (plan D10: not a one-line addition).

## What changed
- Session: the replaced login's other tabs leave (SEC-N1), a launch waiting for the lock refuses a logged-out login
  (SEC-N2), the lost-answer resends stay inside the 30 s window (C2).
- A JOIN_CLOSED during ✕'s Back no longer sends a second Back (F58's guard was a stale closure; found by Q2's test).
- The tap latch on the monotonic clock; the legal links' tap boxes apart; the release check's loopback pattern widened.
- Test hygiene: Q1, Q3 (one keys module), Q4, Q5, C1; MN1's comment; MN2 re-proven.

## Deviations from the design
The legal line's "·" has 6 px more on each side (the tap boxes); no other visual change.

## Contract requests
None.
