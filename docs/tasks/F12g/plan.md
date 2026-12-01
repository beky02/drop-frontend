# F12g plan: the third combined re-review

auto-approved (chain + lane mode, lane A; the PM, 1 Dec 2026: "Run `/task F12g auto` on `task/F12g-rereview-3`, from
local main 7798206"; the owner: "Yes, start F12g"). Branch `task/F12g-rereview-3` from local main 7798206 (F51 and F52
in; contract 0.13.31).

## Understanding
The owner's rule: fixes merged without a second look get one combined review pass before real users. F12a, F12c and
F12f covered BACKLOG §1 through F12e. This pass covers the fifteen rows after F12f's note: F12f's own four fixes, then
F43, F43b, F43c, F44, F45, F46, F47, F47b, F48, F48b, F49, F50, F51 and F52. Each row's original BLOCKERs and MAJORs
and the fixes after its panel are re-read on main's current code by the reviewers its "Re-review:" names. Each verdict
(still fixed / regressed → fixed / moot / code gone) gets file:line on the review commit and its guarding test. A
finding raised now is fixed only in its row's files, proven red then green.

## Doc conflicts and decisions
- **D1 The review commit** is 9d51035f (main 7798206 + this plan). Only docs changed on main since 242fda3 (the spec's
  earlier anchor), so the code is the same (D8).
- **D2 The table** follows F12f's columns: row | finding | verdict | file:line | guarding test | reviewer.
- **D3 Quality splits in two** (the smoke is 3,447 lines): quality A takes the app code and the mock-build e2e (F43,
  F43b, F43c, F48b, F12f's nginx syntax fix); quality B takes `e2e/live-backend.smoke.ts`'s steps (F45, F47b, F49, F52).
- **D4 No design-match** (`touches_ui: false`; no row names it). The flag flips only if a fix changes a screen.
- **D5 MINORs a row's report left as follow-ups stay follow-ups** (the spec) unless a reviewer raises one as a BLOCKER or
  MAJOR. New MINORs: fixed only when under ~5 minutes in a row's files; otherwise a follow-up.
- **D6 Disk:** 11 GB free at the start (the rule: ≥ 10 GB before the final verify, else the PM). Checked again then.
- **D7 Unreviewed commits the "Re-review:" lines miss (the lead's scope):** F12f 90adf077 (`e2e/local-backend.ts`, the
  page budgets' guard) → security; F12f 9c4105cb (`scripts/nginx-syntax*`, added to owns) → quality; F50 5ebbbe42 (+129
  smoke lines: H6 on and off on drop-backend, the Delivered pill step, after F50's panel) → security, quality; F51
  bc39a691 (+90 smoke lines: the receipts step, F34c's replay with the receipts' `bidIds`, after F51's panel) → money,
  contract, quality; F46 2aca23b5 (the catch-up merge's one combined hunk: `features/drops/live-clock.tsx`
  `useCardClock`, F43b's `connection === "live"` gate with F46's no-recall `cardPhase`) → live-clock. Lower risk: F43b
  46839684 (Detail holds its phase with the clock; the stale mini clock lighter) → live-clock; F50's catch-up merge
  7dc6c107 (no combined hunks) → quality at a glance; F43's Q1 guard, "not made red" by its own report → quality tries
  one break.
- **D8 Spec fixes (the lead):** main 7798206 (only docs since 242fda3); §1's note quoted as it reads now; fourteen tasks,
  not thirteen; the uncovered commits in the scope lines; `scripts/nginx-syntax*` in owns.
- **D9 More than two new MAJORs** (the lead) → stop and ask the PM whether their fixes go to a follow-up (F12h); none is
  deferred quietly, and the task merges only with no BLOCKER or MAJOR open (AC 2; spec review S3). Design-match stays
  out: 46839684's dimmed mini clock is a MINOR (the lead's recommendation).
- **D10 Spec review (S1, S2, S4):** F49's original MAJOR Q1/L3 (the 4409 loop's cap, "fixed differently" in 88656b8c;
  §1's F49 row says "MINORs only") gets a verdict from quality B and live-clock (which raised L3); 863154e's other half
  (F12f's `checkScreen()` self-tests for F42 Q2–Q5) goes to quality A at a glance; F50's second catch-up merge e6a870d4
  has no combined hunks. Only 2aca23b5 has one across all fifteen merges.

## Design
One read-only pass on the review commit, seven reviewers in parallel, each on its rows' files:
- **live-clock:** F46 2aca23b5 (the merged `useCardClock`, never reviewed: does a card that loses its socket show a
  phase?); F12f 863154e (the room's resync ladder restarts per lobby spell: `features/live/room-screen.tsx`); F43
  addb05b8 (`EndWatch`'s deadline — no committed "ended" when a reconnect moves it — and the room's Retry hooks, 4409
  reload once online); F43b f4611aa4/46839684/6ecf038 (the cards' and Detail's frozen clocks and phase, 46839684 included); F46
  6208c1f8/5acb1247/168b19a8 (`phaseKindOf`, `cardPhase`'s null and missing branches); F49 88656b8c (the 4409 loop, its MAJOR Q1/L3, D10); F52 403c1474 (the smoke's pause
  and resume, Detail's lobby checks, F44's clock offset L9).
- **security:** F12f bd867f4 (`lib/back*`: a dropped push never advances the place) and 90adf077 (`e2e/local-backend.ts`,
  the page budgets' guard, D7); F43c 6389e9f4/bc9ff81f/9ea6071e (`lib/session.ts`'s offline classification); F44 a5358b19
  (`e2e/smoke-dev-ca.setup.ts`, `e2e/dev-ca-scope.test.ts`, the CA's scope, loopback-only names); F47 (the "Don't show"
  consent path: `features/home/home-data.ts`, the mock's consent rule); F48 1b794e47/9966a1e2 (A2/A3's 503 waits, no tap
  loop on the SMS budget); F50 ab9676db/83336a34 (H6's switch: consent on, never on off) and 5ebbbe42 (the smoke's
  `photoSwitchOnServer`: H6 on and off on drop-backend; the Delivered pill step, D7).
- **quality A:** F43 (`e2e/connection-room.spec.ts`), F43b (`e2e/connection-screens.spec.ts`), F43c
  (`lib/use-retry-when-online.ts`), F48b (`signInWait`, `useSignInWaitLine`, the minutes' rounding), F12f 9c4105cb
  (`scripts/nginx-syntax*` without Docker); F43's Q1 guard: one break tried (D7); F50's 7dc6c107 at a glance;
  863154e's `checkScreen()` self-tests (D10).
- **quality B:** the smoke (`e2e/live-backend.smoke.ts`): F45 (inbox and F29b steps), F47b (the 0.13.29 steps and
  `arrivedSince`), F49 (the four connection steps; its MAJOR Q1/L3, D10), F52 (the F52 steps; Q1 phase 1 after `/config`); F50 5ebbbe42 (H6's
  and the Delivered pill's steps) and F51 bc39a691 (the receipts step, F34c's replay), both after their panels (D7).
- **money:** F44 (the smoke's room bids against the ladder, the 201's balance and `/wallet`), F51 (the receipts' spend:
  the bid log's "(you)", Report a problem's ids, the mock's `ownReceipts`/`receiptIdOf`, FREE_TOKEN not spent;
  bc39a691's receipts step: spend = entry + fees, D7).
- **contract:** F47 and F47b (the mock's stats, onboarding, monthWins by Addis month, `checklistHidden` from the
  preference), F51 (the mock's receipts: unique ids, the window, a cancelled drop as not registered;
  bc39a691's `bidIds` replay against the contract, D7).
- **spec-verifier:** AC 1's table against every row's report (its BLOCKER/MAJOR list and fixes after its panel); AC 2.

## Screens and states
None (no screen changes; `touches_ui: false`). A fix that changes a screen brings its screenshots and design-match.

## Files
- `docs/tasks/F12g/**`: the plan, the verdict table, the findings.
- A finding's fix only, in its row's files (above), with its test; `e2e/**` test fixes (the smoke included).

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | the report's "Every row" table: each row's findings with verdict, file:line on the review commit, guarding test, reviewer |
| 2 | the panel's findings triaged (no BLOCKER or MAJOR open); the final `pnpm verify` under the lock; a full smoke on drop-backend (`DEV_TLS=1`, on power) if a fix touches the smoke |

## Risks
- Money: a receipt spent locally or a FREE_TOKEN counted; the smoke's room bids loosened (money's lane).
- Live: `room-screen.tsx` took F43's `EndWatch` change after F12f's ladder; the merged `useCardClock` (2aca23b5) was
  never reviewed (live-clock's lane).
- Security: the dev CA's trust escaping the smoke; a sign-in or consent path that loops; H6's consent gating the photo
  off, now on the real-backend path too (5ebbbe42).
- Disk: 11 GB free; checked before the final verify (≥ 10 GB, else the PM).
- Smoke: drop-backend freezes while the Mac sleeps (`pmset -g batt` before any run).

## Out of scope
New features; speed work; F53; B25's sync; `apps/admin`; `packages/core-ts` without the PM's word; contract syncs;
BACKLOG §4's follow-ups unless raised as BLOCKER or MAJOR.

## Sub-tasks
None (one read-only pass; a split would run two final verifies).
