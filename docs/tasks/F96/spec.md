---
id: F96
title: "Pin e2e/back.spec.ts's clock at noon Addis: three F58 tests fail after ~19:30 Addis (F95's final verify)"
status: done # done directly on main by the PM, 8 Dec 2026 (red 3 → green 66/66 at 19:54 Addis); todo → in_progress → planned → verifying → done | blocked | superseded
lane: A
depends_on: [] # the flake is on main; F95 doesn't touch the file
frames: []
touches_money: false
touches_live: false
touches_ui: false
touches_api: false
touches_security: false
owns:
  - docs/tasks/F96/**
  - e2e/back.spec.ts
---
# F96 — Pin `e2e/back.spec.ts`'s clock at noon Addis

**Design frames:** —  
**Depends on:** —  
**Read first:** `docs/tasks/F95/report.md` (Automated gate, AC10), `e2e/wallet.spec.ts` (F42's `ADDIS_NOON` and
`page.clock.setFixedTime`), BACKLOG §4 "From F95"

## Goal
Every final `pnpm verify` run after about 19:30 Addis goes red on three F58 tests in `e2e/back.spec.ts`, whatever the
task changed (F95's did on 8 Dec 2026). The mock TV drop then starts after midnight, so phone `/drops/` shows no Join
card and the tests time out on `a[href*="sheet=join"]:visible`. A red gate stops `/pm`'s chain merges. Fix the test,
not the app: run these tests on a page clock fixed at noon Addis, as F42 did for `wallet.spec.ts`.

## Scope
- The F58 tests that need a Join card on phone `/drops/` ("a card's Join → the join sheet → Back closes it…",
  "Forward after Back opens the sheet again…", "a reload on the sheet's entry keeps one Detail under it…") run with
  the page's clock fixed at noon Addis before the first `goto`. Pin the whole F58 describe blocks if that is simpler
  and they stay green.
- One noon helper: reuse or move F42's `ADDIS_NOON` (today local to `e2e/wallet.spec.ts`) into a shared e2e helper
  if a second file now needs it.

Out (do not build here):
- Any app code, mock fixture or other spec. Another time-of-day flake goes to the flake-triager.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. Red first: on main's `e2e/back.spec.ts` with the page clock fixed at 21:00 Addis, the three tests fail (the
   output in `report.md`).
2. Green after: with the noon pin, the three tests pass three runs in a row at the machine's real time, and with the
   machine's time irrelevant (the page clock fixed), the run's output in `report.md`.
3. The whole of `e2e/back.spec.ts` passes on the `static` project; `pnpm check` green.

## Notes
- Light (the owner's 7 Dec rule for tiny changes): a test-only change of a few lines. No design, money or live
  reviewer applies; the PM may run it without a panel or screens, or do it directly with `pnpm check` and the runs
  above.
- F95's report proved the cause: the same three tests with `page.clock.install` at 09:00Z passed 7/7 on F95's branch
  (file restored, not committed).
