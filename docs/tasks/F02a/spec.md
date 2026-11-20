---
id: F02a
title: "Split from F02: core-ts against the golden CSVs"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F01]
frames: []
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n
touches_api: false # true → contract-keeper
touches_security: true # true → security-reviewer (maskMsisdn: phone privacy, CLAUDE.md rule 9)
---
# F02a — core-ts against the golden CSVs

**Design frames:** —  
**Depends on:** F01  
**Read first:** CLAUDE.md, docs/tasks/F02/spec.md, docs/tasks/F02/plan.md, docs/tdd.md §5.1/§6.3,
docs/decisions/ADR-F03-shared-golden.md, contracts/golden/, drop-backend `docs/tasks/B02/spec.md`

## Goal
The clock, phase, fee, limit, money and phone rules the mini-app shows, as pure TypeScript that gives exactly
the backend's answers (the same golden CSVs), so every later screen — countdown, phase badge, next-fee hint, fee
table, max spend, `ETB 1,250` — can rely on one tested source instead of its own sums.

## Scope
- `packages/core-ts`: `elapsedMs`, `phaseIndex`, `resetSeconds`, `hardStop`, `newDeadline`, `nextPhaseAt`,
  `remainingMs`, `formatCountdown`; `feeFor`, `nextFee`, `cumulativeSpend`, `maxSpend`, `validateLadder`;
  `limitCheck`; `maskMsisdn`; `formatEtb(santim, locale)`. Pure; integer ms and santim; no imports.
- Vitest parametrised over `clock_cases.csv`, `phase_cases.csv`, `fee_ladder_cases.csv`,
  `ladder_validation_cases.csv`, `limits_cases.csv`: every row, every expected column, 0 skipped. The `#` line is
  not a row; its parameters (phases, max duration, default ladder, entry) are read from it.
- Invariant tests over seeded random inputs (the backend's B02 properties).

Out (do not build here): F02b and F02c; `refund_alloc_cases.csv` and `hash_chain_cases.csv` (no frontend use
yet); the server-offset estimate from pongs (F05); the shared `useNow` ticker (F03); near-limit thresholds (F06).

## Acceptance criteria
1. All 49 rows of the five golden CSVs pass in Vitest, and a test fails if a row is skipped or a column is not
   checked.
2. A bid never shortens the deadline, never passes the hard stop, and its reset is one of the phase resets;
   cumulative spend never exceeds `maxSpend` (seeded property tests).
3. `formatEtb` gives `ETB 1,250` from `125000` santim in am and en, and throws on a non-integer amount;
   `maskMsisdn("+251912345142")` gives `+251 9•• ••• •42`; `formatCountdown` shows `0:52`, `0:30` right after
   a 30 s reset, `0:00` at or past the deadline, and `5:14:30`.
4. `packages/core-ts` imports nothing and passes its purity lint (no `Date.now()`, no I/O), in `pnpm check`.

## Notes
Split from F02 on 20 Nov 2026 (`docs/tasks/F02/plan.md`, Sub-tasks).
