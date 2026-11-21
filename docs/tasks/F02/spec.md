---
id: F02
title: "core-ts, i18n, telebirr bridge, session"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F01]
frames: ["A1"]
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F02 — core-ts, i18n, telebirr bridge, session

**Design frames:** A1  
**Depends on:** F01  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `packages/core-ts`: `resetSeconds`, `phaseIndex`, `newDeadline`, `nextPhaseAt`, `feeFor`, `nextFee`, `maxSpend`, `validateLadder`, `limitCheck`, `maskMsisdn`, `formatEtb(santim, locale)`. Pure; integer ms/santim.
- Golden tests in Vitest parametrized over `contracts/golden/clock_cases.csv`, `phase_cases.csv`, `fee_ladder_cases.csv`, `ladder_validation_cases.csv`, `limits_cases.csv` (skip the `#` line).
- `packages/i18n`: seed messages from `docs/design/copy/{am,en}.json`; `IntlProvider` (use-intl); `useT()`; missing-key check script used by `pnpm check` (every key in `en` exists in `am`; TODO(am) allowed but reported).
- `packages/telebirr`: `getAuthCode()`, `pay(payload)`, `close()`, `isInTelebirr()`; real implementation calls the telebirr JS bridge (method names are TODO — see drop-backend `docs/telebirr.md`), browser mock returns `test-+251912345142` and simulates pay success/failure/cancel.
- `apps/miniapp/src/lib/session.ts`: on load → auth code → `POST /auth/telebirr` → tokens in memory + `sessionStorage` (no cookies); refresh on 401; `consentRequired` → route to `/welcome`.
- A1 Welcome screen (both languages) → `POST /me/consent`.

## Acceptance criteria
1. All golden CSV rows pass in Vitest.
2. Opening the mini-app with the mock bridge logs in and lands on `/welcome` the first time, `/` after consent.
3. Switching language persists via `PATCH /me/preferences` and survives reload.
4. A1 matches the design frame (screenshots am/en).

## Notes
- 20 Nov 2026: split into [F02a](../F02a/spec.md) (core-ts against the golden CSVs),
  [F02b](../F02b/spec.md) (i18n, telebirr bridge, session) and [F02c](../F02c/spec.md) (A1 Welcome and
  consent) — see `plan.md`, Sub-tasks. F02 is done when all three are.
- 20 Nov 2026: F02a done (`report.md`); F02b and F02c next.
- 20 Nov 2026: F02b done (`../F02b/report.md`); F02c (A1, waits for F03) next.
- 21 Nov 2026: done — F02a, F02b and F02c are all verified (each one's `report.md`). AC 4's frame comparison is
  against design-spec only: the frames aren't exported (F02c report, Gaps).
