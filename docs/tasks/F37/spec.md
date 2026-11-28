---
id: F37
title: "Clock without a hard stop (with B26's golden patch, contract 0.13.14)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F23]
lane: free # whichever lane is free when B26's 0.13.x patch lands (plan §2.4)
backend: [B26] # its regenerated clock_cases.csv / phase_cases.csv, shipped as a 0.13.x patch
owns: [contracts/** (pnpm contract:sync only), packages/api/src/schema.d.ts, packages/live/src/ws-types.ts,
  packages/api/src/implemented.gen.ts, packages/core-ts/**, packages/live/** (type fallout of the patch only),
  "type fallout of the patch elsewhere, one line per site",
  packages/api/src/mocks/** (mock validity and test pins for 0.13.10-0.13.13 only, plan D7),
  packages/api/src/implemented.test.ts, scripts/sync-contracts.test.mjs, e2e/live-backend.smoke.ts,
  docs/tasks/F37/**]
frames: []
touches_money: true # plan D6: the ledger mock's references, maxBids, the join mock
touches_live: true # live-clock-reviewer: the deadline rule every countdown and the practice engine rely on
touches_ui: false
touches_api: true # contract-keeper: the 0.13.x sync
touches_security: false
---
# F37 — Clock without a hard stop

**Design frames:** none  
**Depends on:** F23 (0.13.0 synced; `maxDurationS` already optional in `newDeadline`, and no caller passes it)  
**Backend:** drop-backend B26 merged, its report naming the 0.13.x patch with the regenerated golden files  
**Read first:** CLAUDE.md rule 4, docs/v2/backend-discussion.md §1 (golden files) and §2 (O4, O18),
`../drop-backend/docs/v2-joint-plan.md` §4 (golden files) and Appendix A3 (phases), B26's report and
`../drop-backend/contracts/CHANGELOG.md` for the patch, `contracts/golden/{clock_cases,phase_cases}.csv` as synced,
`packages/core-ts/src/clock.ts`, `packages/core-ts/src/clock.test.ts`, `packages/core-ts/test/golden.test.ts`,
docs/tdd.md §6.3.

## Goal
The countdown follows the V2 rule the server plays: no hard stop, a last phase that resets the clock to 0:10, every
drop ending on its clock. Our clock maths stays bit-for-bit with drop-backend's, proven by the same golden files in the
same pull request.

## Scope
- **One PR, two commits:** `pnpm contract:sync` of B26's 0.13.x patch (pre-approved by the owner), committed alone as
  `contracts: sync 0.13.x` (the real version), then the core-ts change. Our `pnpm check` runs the golden files, so the
  two can't land apart.
- **`packages/core-ts/src/clock.ts`:**
  - `hardStop()` goes, with its export from `index.ts` and its row in `index.test.ts`.
  - `newDeadline` loses the optional `maxDurationS` and the `min(…, hardStop)` clamp: `max(current, now + reset)`.
  - `Phase` gains an optional `kind` (`WARMUP | HEATING | HOT | FINAL | LAST`, the contract's enum, never used to pick
    a phase: `phaseIndex` stays by `fromS`). A 10 s reset is valid input.
  - Whatever column B26's `phase_cases.csv` adds (a kind, say), core-ts computes it: the golden reader fails on a
    column the test doesn't read.
- **`clock.test.ts` and `golden.test.ts`:** parse the new files' parameter comment strictly (no `max_duration_s`; the
  five default phases with LAST at 0:10 from 60 min, as B26 writes them); the row counts in `GOLDEN_FILES` follow the
  new files; the hard-stop property tests go and the rest stay.
- **Type fallout of the patch** (marks B26 removes from `implemented.gen.ts`, `Phase.kind` required, `maxDurationS`
  null): fixed where the compiler points, one line per site, nothing else.
- `packages/core-ts/README.md`: the rule as it now is.

Out (do not build here):
- Any screen keyed on `kind` (F28, F29); the practice engine (F35, which uses `newDeadline` as it is after this).
- Fixtures and the sim (F25 already plays five phases and no hard stop).
- Any other change the 0.13.x patch brings beyond types, test pins and mock validity (pre-approved by the PM, 28 Nov
  2026: the sync takes drop-backend's main, 0.13.13 then 0.13.14): listed in plan.md, no new behaviour.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. The sync commit stands alone, named with the patch's version (`contracts: sync 0.13.13`, then `contracts: sync 0.13.14`: drop-backend moved mid-task, plan D10); `pnpm contract:sync
   --check` is clean.
2. `clock.test.ts`: every row of the regenerated `clock_cases.csv` and `phase_cases.csv` passes; `golden.test.ts`
   counts the new rows without the parser; a changed parameter comment fails (shown).
3. Property tests on random clocks: a bid never shortens the deadline; a bid always gives at least the reset of the
   phase it lands in (no cap); in LAST a bid moves the deadline to at most `now` + 10 s.
4. `rg -n 'hardStop' packages apps` and `rg -n 'maxDurationS' packages/core-ts` find nothing outside the generated
   types (plan D3: the contract's `DropDetail.maxDurationS` stays until B26b, in the mocks and the sim).
5. `pnpm verify` passes; the live room and waiting room area specs still pass on the sim's five phases.

## Notes
- B26 tells drop-frontend before it regenerates the files (joint plan §5); until its patch lands, this task stays
  `todo` and isn't paired with anything.
- If the regenerated files change the default phases or any other golden file, the difference goes in plan.md first.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md.
