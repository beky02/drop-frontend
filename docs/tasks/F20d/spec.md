---
id: F20d
title: "Fake timers in the kept-order and use-join tests"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F20b] # lane A, after F20b (the owner, 25 Nov 2026); it needs only F20a's board
lane: A
backend: [] # nothing: two test files
owns: [apps/miniapp/src/features/topup/kept-order.test.tsx, apps/miniapp/src/features/join/use-join.test.tsx, apps/miniapp/src/features/fairness/fairness.test.tsx] # fairness: one per-test timeout (the owner, 26 Nov 2026)
frames: []
touches_money: true # the join and the kept top-up order: money-reviewer checks that no case is lost
touches_live: false
touches_ui: false
touches_api: false
touches_security: false
---
# F20d — Fake timers in the kept-order and use-join tests

**Design frames:** none (no screen changes)  
**Depends on:** F20b (lane A order, the owner's answer of 25 Nov 2026; split from F20a)  
**Size:** M (~1.5 h)  
**Read first:** CLAUDE.md rules 2 and 5, docs/tasks/F20/spec.md (the parent), docs/tasks/F04f/spec.md (A11),
BACKLOG's F04f row "fake timers next to A11", `apps/miniapp/src/features/topup/kept-order.test.tsx`,
`apps/miniapp/src/features/join/use-join.test.tsx`, F04's report (Q7: fake timers and MSW, `docs/tasks/F04/report.md`).

## Goal
The two slowest money tests run on fake timers, so `pnpm check` stops waiting minutes of real time on them, and every
case they prove still fails when the behaviour it guards breaks.

## Scope
- **`kept-order.test.tsx`** (F04f A11): fake timers for the latch and the deadlines. It runs in real time today, over
  two minutes of every `pnpm check`.
- **`use-join.test.tsx`** (BACKLOG's F04f row "fake timers next to A11", F04e Q6's rest): the helpers `answer()` and
  A1's `flush()` keep a 5 ms real-time wait; the join cases in this file wait in real time (F04b Q8).

Out (do not build here):
- `welcome.test.tsx`'s fake-timer helper (F02c Q2): F33.
- Any test file other than these two (and `fairness.test.tsx`'s per-test timeout), and any change to the code under
  test.
- The rest of F04f (A5 → F22, A13 → F24, A4 and "Try again waits for `Retry-After`" → F27, SEC1–SEC3 → F33).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `kept-order.test.tsx` runs on fake timers: every case kept (the count before and after), its run time before and
   after (`pnpm vitest run`), and one deliberate break per deadline and latch shown still caught.
2. `use-join.test.tsx` has no real-time wait left (`answer()`, `flush()` and the join cases): every case kept, run
   time before and after, and a deliberate latch or deadline break still caught.
3. `pnpm check` passes.

## Notes
- 26 Nov 2026, the owner's answers at the start (PM's message): start now (lane A, F20d before F21); fold in a per-test
  timeout for `fairness.test.tsx` › "the bid log pages on from the last seq…" (BACKLOG "From F20a"), in `owns:`, its
  BACKLOG row ticked in the report.
- Split from F20a on 25 Nov 2026 (the owner's answer at F20a's gate): F20a's old AC5. F20a set `touches_money: false`;
  this task carries it.
- Fake timers clash with MSW here (F04 Q7): the plan picks how (for example `shouldAdvanceTime`, or faking only the
  timers the code under test uses) and says why.
- F04b Q8 named the join tests' real-time sleeps (`pastLatch`, the 1 s `Retry-After`); `join.test.tsx`,
  `money-actions.test.tsx`, `topup-sheet.test.tsx` and `refresh-handover.test.tsx` have `pastLatch` too. The owner
  limited this task to the two files above: the plan says which of those sleeps are in them, and the rest stays a
  BACKLOG row.
