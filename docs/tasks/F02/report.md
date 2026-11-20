# F02 — report (F02a: core-ts against the golden CSVs)

Branch `task/F02-core-ts`. This run covers **F02a**; F02b and F02c report in their own folders.

## Review brief

- **Changed:** `packages/core-ts` — `clock.ts` (`serverNowMs`, `elapsedMs`, `phaseIndex`, `resetSeconds`,
  `hardStop`, `newDeadline`, `nextPhaseAt`, `remainingMs`, `formatCountdown`), `fees.ts` (`feeFor`, `nextFee`,
  `cumulativeSpend`, `maxSpend`, `validateLadder`), `limits.ts`, `money.ts` (`formatEtb`), `phone.ts`
  (`maskMsisdn`); tests over five golden CSVs (49 rows) + seeded properties; `test/golden.ts` reader. Lint:
  `packages/config/eslint.mjs` (core-ts `src` import allowlist). Docs: README, frontend-patterns, the F02 split.
- **Risk:** money — `formatEtb` (the only `/ 100`), `validateLadder` order and integer 1.7× step; clock — phase
  boundary `≥ fromS`, pauses, rounding up, server-time `nowMs`; privacy — `maskMsisdn` keeps 3 digits.
- **Your decisions (plan gate, 20 Nov 2026):** the split; plan decisions 2–10.
- **Not done:** F02b, F02c; refund/hash-chain goldens; the pong offset estimator (F05). No app imports core-ts yet.

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| Typecheck, lint (boundaries, core-ts purity allowlist), unit tests, golden tests, contract types, Prettier, static guard | PASS | `pnpm check` (in `pnpm verify`) |
| Static export build (live, then mock) | PASS | `pnpm build`, `pnpm build:mock` (in `pnpm verify`) |
| Size budget | PASS | `pnpm size` — 214.68–214.91 kB of 300 kB per route, unchanged from F01d (nothing imports core-ts yet) |
| Playwright e2e + axe | PASS | `playwright test --project=live` 14 passed · `--project=static` 65 passed · `--project=dev` 2 passed; no flaky |

`pnpm verify` run 1 (before review, exit 0): core-ts 120 tests; api 315, config 34, live 16, i18n 6, miniapp 4,
scripts 76; e2e 14 + 65 + 2 passed. **Run 2 (after review round 1, exit 0):** core-ts 132 tests in 7 files (0
skipped), config 37 (the new purity tests), the rest unchanged; size-limit 14 routes 214.68–214.91 kB; e2e
live 14, static 65, dev 2 passed; no flaky. The `[MSW] Error: intercepted a request without a matching request
handler` line in the api tests is an existing test of unhandled requests (also on main).

Size for the next perf review: 214.68–214.91 kB per route (live).

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| F02 #1 / F02a #1 — every golden row passes | PASS | `clock.test.ts › clock_cases.csv` (11), `› phase_cases.csv` (9), `fees.test.ts › fee_ladder_cases.csv` (10), `› ladder_validation_cases.csv` (13), `limits.test.ts › limits_cases.csv` (6): 49/49, 0 skipped. `golden.test.ts › <file> has <n> data rows`; `readGolden` throws if a data line isn't a row or the header differs from the columns; `eachGoldenRow` fails a row whose checked column no assertion read (`› fails a row whose checked column the test never read`); the parameter comments are parsed or pinned |
| F02a #2 — clock and spend invariants | PASS | `clock.test.ts › properties` (500 seeded cases in three regimes; `› covers every branch` asserts ≥ 50 kept, extended and capped), `fees.test.ts › properties` (500 ladders, checked against sums computed in the test) |
| F02a #3 — formatEtb, maskMsisdn, formatCountdown | PASS | `money.test.ts` (5), `phone.test.ts` (19), `clock.test.ts › formatCountdown` (4) |
| F02a #4 — purity | PASS | `packages/config/eslint.test.ts › packages/core-ts is pure` (8 tests): `Date.now()`, `new Date()`, `Math.random()`, `fetch`, and any non-`./` import in `src` (`node:fs`, `fs`, `axios`, `dayjs`, `../test/golden`, `@drop/i18n`) fail lint; red before the review-round fix (2 failed), green after |
| F02 #2–#4 | — | F02b / F02c |

## Tests proven

Each behaviour was broken once (a scripted mutation, the file restored after), the named tests failed, then passed
again.

| Test(s) that failed | What was broken |
| --- | --- |
| `clock_cases › heating_boundary`, `phase_cases › elapsed 1200000/2100000/2700000 ms`, `nextPhaseAt` ×2 | phase lookup `elapsed ≥ fromS` → `>` |
| `clock_cases › heating_boundary`, `› never_shorten`, `properties › a bid never shortens the deadline` | dropped `max(current, …)` |
| `clock_cases › hard_stop_caps`, `› hard_stop_with_pause`, `properties › a bid never passes the hard stop` | dropped `min(…, hardStop)` |
| `clock_cases › hard_stop_with_pause`, `elapsedMs and hardStop` | hard stop ignores pauses |
| `clock_cases › paused_shifts_phase`, `elapsedMs and hardStop`, `nextPhaseAt › moves later by the paused time` | elapsed ignores pauses |
| `nextPhaseAt › moves later by the paused time` | next phase ignores the pause |
| `phaseIndex › is the first phase before the start` | negative elapsed → last phase |
| all 11 `clock_cases` rows, `properties › resets by one of the phase resets` | `resetS + 1` |
| `formatCountdown › rounds up to the second…` | `Math.ceil` → `Math.floor` |
| `remainingMs › never goes below zero` | dropped `max(0, …)` |
| `remainingMs › is the deadline minus the client clock…` | server offset sign flipped |
| `fee_ladder_cases › bid 1…10` | `feeFor` off by one |
| `fee_ladder_cases › bid 1…10` | `nextFee` returns the current fee |
| `fee_ladder_cases` (10), `cumulativeSpend › is the entry fee alone…` | cumulative spend without the entry fee |
| `ladder_validation_cases › doubling_proposal`, `› demo_ladder` | `FEE_ABOVE_50` checked after the step checks |
| `validateLadder › allows exactly a 1.7× step…` | step `>` → `≥` |
| `ladder_validation_cases › total_200` | total `>` → `≥` |
| `ladder_validation_cases › decreasing` | non-decreasing check removed |
| `validateLadder › a fee below ETB 1 is FEE_NOT_POSITIVE` | too-low check `fee ≤ 0` |
| `ladder_validation_cases › entry_too_high`, `validateLadder › …edges` | entry check removed |
| `ladder_validation_cases › eleven_bids` | 11 bids allowed |
| `limits_cases › exactly_daily` | daily `>` → `≥` |
| `limitCheck › checks the daily limit before the monthly one` | monthly checked first |
| `limits_cases › over_daily_by_1`, `› entry_counts`, `limitCheck › daily before monthly` | charge (entry fee) ignored |
| `limitCheck › takes the API's limits object as it comes…` | (self-review fix, below) validating every property with `Object.entries` — failed with `RangeError: pendingDailyLimitSantim…` before the fix |
| `formatEtb › formats… in am`, `› in en`, `› two decimals…`, `› debit…` | no digit grouping |
| `formatEtb › formats… in am`, `› in en`, `› debit…` | always two decimals |
| `formatEtb › shows two decimals only when there are santim` | santim not zero-padded |
| `formatEtb › writes a debit with a minus sign…` | U+2212 → ASCII hyphen (first attempt didn't apply: Prettier had rewritten the `−` escape as the character; re-run on the character) |
| `formatEtb › throws on a non-integer…` | integer guard removed |
| `maskMsisdn` 9 tests | 3 last digits shown |
| `maskMsisdn` 9 tests | first national digit dropped |
| `maskMsisdn › null for "91234514"` | 8-digit national accepted — **stayed green at first**; added the row, then it failed |
| `maskMsisdn › null for "091234514"` | a national number starting with 0 accepted — found while fixing the above; the parser now requires `[1-9]` |
| `golden.test.ts › rejects a header that differs…` | header check removed |
| `golden.test.ts › returns the # line as the comment…` | `#` line read as a row |
| clock, fees and limits suites fail to load (`clock_cases.csv: parsed 10 rows from 11 data lines`) | parser drops the last row — **the first row-count test didn't catch it** (it counted raw lines only); `readGolden` now compares the two |

Review round 1 fixes (each test failed without the fix or against the bug it now guards, and passes with it):

| Test(s) that failed | What was broken |
| --- | --- |
| `eslint.test.ts › imports only its own modules in src…`, `› fails on Math.random()` | the old denylist (before `409ca53`): 2 failed, then green |
| `properties › covers every branch: kept, extended and capped deadlines` | the old single-regime generator (Q1: 1 capped case in 500) |
| `clock_cases › hard_stop_caps`, `› hard_stop_with_pause`, `properties › covers every branch…`, `› a bid never passes the hard stop` | dropped `min(…, hardStop)` |
| `phase_cases.csv › elapsed …` (9) | deleted the `expected_reset_s` assertion (Q4: `Golden columns not checked`) |
| `fee_ladder_cases › bid 2…10`, `properties › cumulative spend starts at the entry fee…` (on its own) | the entry fee charged once per bid (Q3) |
| `cumulativeSpend and maxSpend › rejects a negative ladder fee…` | `assertLadder` back to integers only (Q6/M1) |
| `formatEtb › names an unknown locale…` | no locale check (M3) |
| `remainingMs` ×2, `serverNowMs › is the client clock corrected…` | `serverNowMs` offset sign flipped (L1) |
| `formatCountdown › rounds up…`, `› rounds up across a minute and an hour` | rounding down (L5) |


## Self-review

- Server is right: n/a (no UI, no requests).
- Money: santim integers throughout; `formatEtb` is the only santim → text, with the only `/ 100` (exact, on a
  multiple of 100); no `toFixed` / `parseFloat`; the guardrail numbers live only in `LADDER_RULES`; non-integers
  throw. **Fixed:** `limitCheck` validated every property, so spreading the API's `Limits` threw (`e0fd057`).
- Clock: no `Date.now()` / `new Date()` in `core-ts` (lint, proved); `formatCountdown` rounds up; offsets are
  integer ms — noted in the README for F05 (half an RTT can be `.5`).
- Idempotency, static export, copy, screens: n/a.
- New values: nothing in the apps uses the new exports yet; `index.test.ts` pins the public API.
- Async tests: none (pure, synchronous).
- Boundaries and privacy: `core-ts` imports nothing; `maskMsisdn` output is exactly 3 digits of the number.
- Docs: plan Files list updated for `guards.ts`'s three helpers and `index.test.ts`, and in review round 1 for
  `packages/config/eslint.mjs` / `eslint.test.ts` and `packages/core-ts/package.json`.

## Screens

None — F02a has no UI.

## Review findings

Panel: spec-verifier, quality-reviewer, money-reviewer, live-clock-reviewer, security-reviewer, perf-budget
(contract-keeper, design-match and a11y-i18n not triggered: no API, UI or i18n change). Verdicts: quality FAIL (2
MAJOR), the other five PASS. No BLOCKER, so no re-review; each fix is confirmed by a test (Tests proven).

| ID | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| Q1 | quality | MAJOR | Clock property generator hit the hard-stop cap once in 500 cases | Fixed in `c6a9660`: three regimes, coverage asserted (≥ 50 each), plus a "≥ min(now + reset, stop)" property |
| Q2 | quality (also security SEC1, spec S1) | MAJOR | core-ts purity lint was a denylist: `node:fs`, `axios`, `dayjs`, `../test/*` passed | Fixed in `409ca53`: `src` imports only `./…` (allowlist), `Math.random` banned; `eslint.test.ts` |
| Q3 | quality (also spec S2) | MINOR | Spend property compared `maxSpend` with itself | Fixed in `c6a9660`: checked against sums computed in the test |
| Q4 | quality | MINOR | Nothing enforced that every checked column is asserted | Fixed in `c6a9660`: `eachGoldenRow` / `checkRow` |
| Q5 | quality (also spec S3) | MINOR | Guardrail and `phase_cases` comments not pinned | Fixed in `c6a9660` (and `limits_cases`' comment) |
| Q6 | quality (also money M1) | MINOR | Negative ladder fees accepted by `feeFor`/`maxSpend` | Fixed in `c6a9660` |
| Q7 | quality | MINOR | README overstated when `validateLadder` throws | Fixed in `de9059e` |
| M2 | money | MINOR | Check order partly inferred; sub-ETB fees not covered by the golden | Wording fixed in `de9059e` (plan decision 3, README, JSDoc); golden rows → follow-up 1 (contract request) |
| M3 | money | MINOR | Unknown locale (`om`) failed with an obscure `TypeError` | Fixed in `c6a9660`: `RangeError` naming it; F02b maps `om` (its spec) |
| M4 | money | MINOR | Caller rules: free entry reads "Free", a credit's "+" | Fixed in `de9059e` (README, as the caller's rule) |
| M5 | money | MINOR | `chargeSantim` meaning for a free-token bid | Fixed: docstring (`c6a9660`) and README (`de9059e`) leave it to the server's rule; F06 decides use |
| L1 | live-clock | MINOR | `nowMs` must be server time; no helper | Fixed in `c6a9660`: `serverNowMs`, used by `remainingMs` |
| L2 | live-clock | MINOR | What to pass while PAUSED was undefined | Documented (`c6a9660`, `de9059e`); a PAUSED snapshot has no `pausedAt` → follow-up 2 |
| L3 | live-clock | MINOR | Fractional offset throws; untested | Test added (`c6a9660`); the rounded estimator → follow-up 2 |
| L4 | live-clock | MINOR | `newDeadline` extends a passed deadline | Documented: accepted bids only, check `TOO_LATE` first (`c6a9660`) |
| L5 | live-clock | MINOR | Missing rollover / at-deadline / before-start tests; weak reset property | Tests and an independent-phase property added (`c6a9660`); "final ≤ 10 s" and `lateByMs` helpers → follow-up 3 |
| SEC2 | security | MINOR | Skill didn't say `maskMsisdn` is own-number only, `null` → "number hidden" | Fixed in `de9059e` |
| S4 | spec | MINOR | Plan named a test that doesn't exist | Fixed in `de9059e` |
| S5 | spec | MINOR | F02b scope dropped `IntlProvider` | Fixed in `de9059e` |
| S6 | spec | MINOR | Review brief over 12 lines | Fixed (9 lines) |
| P1 | perf | MINOR | No `"sideEffects": false` | Fixed in `c6a9660` |
| P2 | perf | MINOR | The first importer must add `@drop/core-ts` to the mini-app's deps and `transpilePackages` | Follow-up 3 (F03) |

Notes (no decision needed):
- perf: whole package 1.7 kB gz standalone; a tick (`remainingMs` + `formatCountdown`) ≈ 18 ns on this Mac.
- security: eight session/bridge requirements recorded in `docs/tasks/F02b/spec.md` and one in F02c's.
- contract notes for F05: the snapshot's `startedAt` / `pausedTotalMs` are not `required`; PRD §4.2 says "ladder
  total ≤ ETB 200" where the golden counts entry + ladder (the code follows the golden).
- design: `formatCountdown` has no day unit (a B1 wait over 24 h reads `26:14:30`) — F07 decides the copy.

## Gaps

- `validateLadder`'s order beyond what the golden rows fix, and fees that aren't whole ETB, are unconfirmed:
  drop-backend has no `app/core` yet (follow-up 1).
- `formatEtb` and `maskMsisdn` match the backend only through B02's spec examples; there is no golden CSV for them.
- Nothing in the apps uses `core-ts` yet, so the bundle cost (≈ 1.7 kB gz whole) shows up when F03 imports it.

## What changed

- `packages/core-ts`: the clock, phase, fee, ladder, limit, money and phone rules of drop-backend B02, pure and
  integer-only, with `serverNowMs` for server time.
- 132 tests: all 49 golden rows (every column read, every row parsed, parameter comments parsed or pinned) and
  seeded property tests that cover every branch.
- The core-ts `src` lint is an allowlist (only its own modules; no clock, randomness or I/O).
- F02 split into F02a (this), F02b (i18n, telebirr, session) and F02c (A1), with each one's open points.

## Deviations from the design

None — no UI.

## Contract requests

None written. Proposed (follow-up 1): golden rows for drop-backend.

## Follow-ups

1. **Contract request to drop-backend** (your call): golden rows that fix the rest of `validate_ladder`'s check
   order and say whether fees must be whole ETB (or `multipleOf: 100` on `ladderSantim`), plus
   `format_etb_cases.csv` / `phone_mask_cases.csv` so formatting parity is tested, not assumed.
2. **F05:** the pong offset estimator in `core-ts`, rounded to integer ms; a PAUSED snapshot carries no `pausedAt`
   or remaining time, so a reconnect during a pause can't freeze the clock — raise it then.
3. **F03:** add `@drop/core-ts` to the mini-app's dependencies and `transpilePackages`; a "final ≤ 10 s" helper
   in `core-ts` next to `formatCountdown`. **F06:** a `lateByMs` → "0.4 s" helper (C8).
4. **F02b / F02c:** start from the open points and security requirements in their specs; F02c needs the A1
   frames exported to `docs/design/frames/`.

