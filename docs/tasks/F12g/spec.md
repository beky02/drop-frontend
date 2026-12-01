---
id: F12g
title: "The third combined re-review: BACKLOG §1's rows after F12f (F12f's own, F43 to F52), before real users"
status: planned # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # the PM, 1 Dec 2026 (the owner: "Yes, start F12g")
depends_on: [F52]
frames: []
touches_money: true
touches_live: true
touches_ui: false # flip (and bring in design-match's screens) if a fix changes a screen
touches_api: true
touches_security: true
owns:
  - the rows' globs below, for a finding's fix only
  - e2e/** # test fixes only (the smoke included)
  - scripts/nginx-syntax* # F12f's 9c4105cb (the lead, at the plan)
  - docs/tasks/F12g/**
---
# F12g — The third combined re-review

**Read first:** docs/tasks/BACKLOG.md §1 (the note at its top: "Still not re-reviewed: F12f's own row and every row after it (F43 to F52)", and every
row after it); docs/tasks/F12f/report.md and F12a's and F12c's (how a verdict is recorded); memory
`no-re-review-for-bug-fixes`.

## Goal
The owner's rule (22 Nov 2026): fixes merged without a second look get one combined review pass before real users.
F12a, F12c and F12f covered every row through F12e. On 30 Nov – 1 Dec fourteen more tasks merged, each with one review
pass and its fixes proven red then green but not re-reviewed. The owner (1 Dec 2026): "Yes, start F12g".

## Scope — the rows and their reviewers (each row's "Re-review:" names them)
- **F12f** (its own four fixes): live-clock on `features/live/room-screen.tsx`'s resync ladder, security on `lib/back*` and on 90adf077 (`e2e/local-backend.ts`, the page budgets' guard), quality on
  9c4105cb (`scripts/nginx-syntax*` without Docker).
- **F43**: live-clock on `EndWatch`'s deadline and the room's Retry hooks, quality on `e2e/connection-room.spec.ts`.
- **F43b**: live-clock on the cards' and Detail's frozen clocks (46839684 included), quality on `e2e/connection-screens.spec.ts`.
- **F43c**: security on `lib/session.ts`'s offline classification, quality on `lib/use-retry-when-online.ts`.
- **F44**: security on `e2e/smoke-dev-ca.setup.ts` and `e2e/dev-ca-scope.test.ts`, money on the smoke's room bids.
- **F45**: quality on the smoke's inbox and F29b steps.
- **F46**: live-clock on `phaseKindOf` and `cardPhase`'s null and missing branches, and on 2aca23b5's merge of
  `useCardClock` (F43b's `connection === "live"` gate with F46's no-recall phase).
- **F47**: security on "Don't show"'s consent path, contract on the mock's stats and onboarding.
- **F47b**: quality on the smoke's 0.13.29 steps, contract on the mock's monthWins and onboarding.
- **F48**: security on A2/A3's 503 waits (no tap loop on the SMS budget).
- **F48b**: quality on `signInWait` and the minutes' rounding.
- **F49**: quality on the smoke's four connection steps.
- **F50**: security on H6's switch (consent on, never on off), and on 5ebbbe42's smoke steps (H6 on drop-backend,
  the Delivered pill), never reviewed; quality on those steps.
- **F51**: money on the receipts' spend, contract on the mock's receipts; bc39a691's smoke steps (the receipts step,
  F34c's replay with the receipts' `bidIds`), never reviewed: money, contract, quality.
- **F52**: quality on the smoke's F52 steps, live-clock on the pause/resume and lobby checks.

Read-only reviewers on main's code (main 7798206: only docs changed since 242fda3). Each finding's fix is proven red then green, in the row's
files only. A row's MINORs that its own report left as follow-ups stay follow-ups unless a reviewer raises one as a
BLOCKER or MAJOR.

Out: new features; speed work (deferred by the owner); F53 (waits for the owner's design); B25's sync; `apps/admin`;
`packages/core-ts` without the PM's word; contract syncs.

## Acceptance criteria
1. One report row per §1 row above: its verdict (still fixed / regressed → fixed / moot / code gone), file:line on the
   review commit, the guarding test and the reviewer. The PM edits §1 from that list.
2. No BLOCKER or MAJOR left open; `pnpm verify` green; if a fix touches the smoke, a full smoke run on drop-backend
   (`DEV_TLS=1`) green.

## Notes
- Size M (~2–3 h). The Mac must stay on power for any smoke run (drop-backend freezes while it sleeps).
