---
id: F04f
title: "Split from F04e: part A's second half — clocks, aborted reads, fast tests, G3's wrap"
status: blocked # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04e]
frames: ["G3"] # A13 only
touches_money: true # true → money-reviewer (the top-up and join deadlines, the top-up create's resend)
touches_live: true # true → live-clock-reviewer (A4: a monotonic clock for durations)
touches_ui: true # true → design-match + a11y-i18n (G3's "Wi-Fi", en and am)
touches_api: true # true → contract-keeper (query functions in packages/api take the signal; M4 against the replay rule)
touches_security: false # true → security-reviewer
---
> **25 Nov 2026 (V2 plan):** folded into the V2 tasks: A11 → F20, A5 → F22, A13 → F24, A4 → F27, SEC1/SEC2 → F33 (closes it); M4 → F04g; docs/v2/plan.md §1.

# F04f — Part A's second half: clocks, aborted reads, fast tests, G3's wrap

**Design frames:** G3 (design-spec §6; no frames are exported yet)  
**Depends on:** F04e (both edit the deadlines in `lib/answer-by.ts` and the join's code).  
**Read first:** CLAUDE.md rules 2, 3 and 5, docs/tasks/F04e/spec.md (the ids below are its part A ids),
docs/tasks/F04d/report.md (Review findings: money note, perf-2, quality-6, design-3, contract-1),
`contracts/openapi.yaml` `POST /wallet/topups` (201: "Order created, or this key's order continued"; a replay's
`telebirrPayload` is null unless the sheet is payable now) and the global Idempotency-Key rule.

## Goal
Split from F04e at its plan gate (25 Nov 2026): F04e's part A was over two hours, so its first half (A1, A2, A7, A8–A10)
stays in F04e and this task takes the rest. When done, a phone clock set back can't stretch a top-up's or a join's
minute, a read that timed out stops holding a connection, `pnpm check` loses the two minutes `kept-order.test.tsx`
spends in real time, and G3 keeps "Wi-Fi" whole.

## Scope
| # | From | What is wrong | Fix to consider |
| --- | --- | --- | --- |
| A4 | F04d money, live note | the deadlines use `Date.now()`: a phone clock set back can stretch the minute | a monotonic clock (`performance.now()`) for durations in `lib/answer-by.ts` and its callers, or prove it can't |
| A5 | F04d perf-2 | a timed-out `GET /me` or `/wallet` isn't aborted and holds a connection | the query functions in `packages/api/src/queries.ts` pass TanStack's `signal`; list each screen's cancel-on-unmount |
| A11 | F04d quality-6 | `kept-order.test.tsx` runs in real time, over two minutes of every `pnpm check` | fake timers for the latch and the deadlines |
| A13 | F04d design-3, F08a D5 | "Wi-Fi" breaks across lines on G3 at 360 px | keep the word whole (a non-breaking hyphen or a no-wrap span) |
| A14 | F04d contract-1 | frontend-patterns says "no answer → keep" without the exception after a cancelled sheet | one line in `.claude/skills/frontend-patterns/SKILL.md` (ask the owner before editing `.claude/`) |
| M4 | F01b M4 | the top-up create is never resent on its own, though 0.12.1 documents its replay | opt the create into `shouldRetryMutation` (one resend, same key, on NETWORK only) |

Out (do not build here):
- F04e's A1, A2, A7–A10 (done there), A3 and part B (F04g), A6 (done by F07b), A12 (its own later task, with moving
  A4b onto `use-topup-flow.ts`: BACKLOG §4, F07b's `useJoinFlow` row).
- Pausing polls while hidden (F07's). Lazy-loading `TopupSheet` (its own BACKLOG row).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. A4: a test sets the wall clock back during a top-up's and a join's deadline and the deadline still ends on time; it
   fails on the code before this task. Or, if it can't stretch, the proof is written in `report.md` with the test that
   shows it.
2. A5: every query function in `packages/api/src/queries.ts` passes the query's `signal`; a test shows a timed-out
   `GET /me` and `GET /wallet` aborted (fails before). `report.md` lists each screen's reads and what cancels them on
   unmount.
3. A11: `kept-order.test.tsx` on fake timers, with its run time before and after (`pnpm vitest run`), every case kept,
   and one deliberate break per deadline and latch shown still caught.
4. A13: G3 shows "Wi-Fi" on one line at 360 × 800 in en and am (`pnpm screens --grep G3`), and every other string
   with "Wi-Fi" is checked.
5. A14: the line is in the skill, after the owner's yes (recorded with its date).
6. M4: a test shows one resend after a lost answer with the same key, none after a 4xx or a 503, and a replay whose
   `telebirrPayload` is null never opens a sheet and never makes a new key. If that last part needs F04g's reopen, M4
   moves to F04g instead (say so at the plan gate).
7. `pnpm verify` passes, and F04d's and F04e's suites still pass.

## Notes
- **Review limit (the owner, 22 Nov 2026):** one review pass; each fix is proven by its test failing first.
- A13 and A14 edit `packages/i18n` and `.claude/`: the i18n edit conflicts with any mini-app task running alongside.
- A5 is the piece that can grow ("every screen"). If the screen list runs past the hour, ship the `packages/api`
  change with its test and leave the per-screen audit as a BACKLOG row.
- BACKLOG rows for this task's gate: fake timers in the join tests (`F04b Q8`) and `welcome.test.tsx` (`F02c Q2`),
  next to A11; "Try again" waits for `Retry-After` (`F04b C3`), which drop-backend's 0.12.2 makes likelier for the join
  (a repeat while the first runs answers 503 with `Retry-After`), once 0.12.2 is synced.
