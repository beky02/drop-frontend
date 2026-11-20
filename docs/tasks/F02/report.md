# F02 — report (F02a: core-ts against the golden CSVs)

Branch `task/F02-core-ts`. This run covers **F02a**; F02b and F02c report in their own folders.

## Review brief

- **What changed.** `packages/core-ts` gains the backend's pure rules (drop-backend B02), all integer ms / santim,
  no imports: clock and phases (`clock.ts`: `elapsedMs`, `phaseIndex`, `resetSeconds`, `hardStop`, `newDeadline`,
  `nextPhaseAt`, `remainingMs`, `formatCountdown`), fees (`fees.ts`: `feeFor`, `nextFee`, `cumulativeSpend`,
  `maxSpend`, `validateLadder`, `LADDER_RULES`), `limits.ts` (`limitCheck`), `money.ts` (`formatEtb`), `phone.ts`
  (`maskMsisdn`), `guards.ts` (internal). Tests: `src/*.test.ts` over five golden CSVs (49 rows) plus seeded
  properties; `test/golden.ts` (CSV reader: the header must equal the checked columns, every data line must parse
  to a row), `test/random.ts`. Docs: `packages/core-ts/README.md`, `.claude/skills/frontend-patterns/SKILL.md`,
  the F02 split (`docs/tasks/F02/plan.md`, `F02a|b|c/spec.md`, README table).
- **Where the risk is.** Money: `formatEtb` (`ETB 1,250`, `ETB 1,250.50`, `−ETB 8`, integer arithmetic; the only
  `/ 100`) and `validateLadder` (santim, check order, `next × 10 ≤ prev × 17`). Clock: phase boundary `≥ fromS`,
  pauses in `elapsed` and the hard stop, `formatCountdown` rounding **up**, `remainingMs` clamped at 0. Privacy:
  `maskMsisdn` keeps the first national digit and the last two.
- **Your decisions (plan gate, 20 Nov 2026):** the split; decisions 2–10 in `plan.md` (santim `validateLadder`
  with a 1–99 santim fee → `FEE_NOT_POSITIVE`; `formatEtb` forms; countdown rounds up; bad input throws).
- **Not done here:** F02b (i18n, telebirr, session), F02c (A1); `refund_alloc_cases` / `hash_chain_cases`; the
  pong offset estimate (F05). Nothing in the apps imports `core-ts` yet.

## Automated gate

| Check | Result | Command |
| --- | --- | --- |
| Typecheck, lint (boundaries, core-ts purity), unit tests, golden tests, contract types, Prettier, static guard | PASS | `pnpm check` (in `pnpm verify`) |
| Static export build (live, then mock) | PASS | `pnpm build`, `pnpm build:mock` (in `pnpm verify`) |
| Size budget | PASS | `pnpm size` — 214.68–214.91 kB of 300 kB per route, unchanged from F01d (nothing imports core-ts yet) |
| Playwright e2e + axe | PASS | `playwright test --project=live` 14 passed · `--project=static` 65 passed · `--project=dev` 2 passed; no flaky |

`pnpm verify` (run 1, exit 0): core-ts 120 tests in 7 files (0 skipped); api 315, config 34, live 16, i18n 6,
miniapp 4, scripts 76; size-limit 14 routes 214.68–214.91 kB; e2e 14 + 65 + 2 passed. The `[MSW] Error:
intercepted a request without a matching request handler` line in the api tests is an existing test of unhandled
requests (also on main).

Size for the next perf review: 214.68–214.91 kB per route (live).

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| F02 #1 / F02a #1 — every golden row passes | PASS | `clock.test.ts › clock_cases.csv` (11), `› phase_cases.csv` (9), `fees.test.ts › fee_ladder_cases.csv` (10), `› ladder_validation_cases.csv` (13), `limits.test.ts › limits_cases.csv` (6): 49/49. `golden.test.ts › <file> has <n> data rows`; `readGolden` throws if a data line isn't a row or the header differs from the checked columns |
| F02a #2 — clock and spend invariants | PASS | `clock.test.ts › properties` (3 × 500 seeded cases), `fees.test.ts › properties` (500 ladders) |
| F02a #3 — formatEtb, maskMsisdn, formatCountdown | PASS | `money.test.ts` (4), `phone.test.ts` (19), `clock.test.ts › formatCountdown` (3) |
| F02a #4 — purity | PASS | `pnpm check` lint; proved by appending `Date.now()`, `new Date()`, `fetch`, `sessionStorage` and an `@drop/api` import to `clock.ts`: 5 lint errors (`no-restricted-properties`, `no-restricted-syntax`, `no-restricted-globals` ×2, `boundaries/dependencies`), file restored |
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
- Docs: plan Files list updated for `guards.ts`'s three helpers and `index.test.ts`.

## Screens

None — F02a has no UI.
