# F20d — plan

**Auto-approved** (chain mode, lane A, lane mode, started by /pm on 26 Nov 2026). The owner's answers given up front:
(1) start F20d now (lane A order F20d before F21); (2) fold in a per-test timeout for `fairness.test.tsx` › "the bid
log pages on from the last seq…" (BACKLOG "From F20a"), add that file to `owns:`, and tick that BACKLOG row in the
report rather than in BACKLOG.md.

## Understanding
`kept-order.test.tsx` (87 cases) waits out the tap latch, short sleeps and short deadlines in real time: about three
minutes of every uncached `pnpm check`. `use-join.test.tsx` (7 cases) keeps two 5 ms real flushes and a real 1 s
`Retry-After`. This task moves both files onto Vitest's fake timers, so each wait becomes a jump of the fake clock,
without dropping a case or weakening what any case proves: each one still fails when the latch or deadline it relies
on breaks. Only the two test files change (and one timeout in a third); no app code.

## Doc conflicts and decisions
- **No product, copy, contract or design conflict.** No design-spec §2 correction applies (no screen changes).
- **How fake timers live with MSW here (spec note, F04a/F04 Q7).** One approach for both files:
  `vi.useFakeTimers({ shouldAdvanceTime: true })` from `beforeEach`, real timers back in `afterEach`. Why:
  - Testing Library's `waitFor`/`findBy*` poll with the global `setInterval`/`setTimeout`, and only drive fake timers
    themselves under Jest. Fully frozen timers would leave every `waitFor` without its poll and its timeout.
  - TanStack Query batches its notifications on `setTimeout(0)`: frozen, no query or mutation result reaches React.
  - MSW's answers and the mock's fetch resolve on real I/O turns, not on timers.
  With `shouldAdvanceTime` the fake clock also moves with real time, so all of that keeps working as it does today,
  while each fixed wait the tests slept through (the 550 ms latch, the 50–150 ms "nothing more happens" checks, the
  400 ms and 1.5 s limits, the 1 s `Retry-After`) becomes an explicit jump. Faking only some timers (e.g.
  `toFake: ["setTimeout", "Date"]`) doesn't work: `waitFor`'s timeout and TanStack's batching are themselves
  `setTimeout`. Four kept-order cases ("the app's own limit is a minute") already prove this mode with MSW.
- **`advanceTimeDelta: 1`** (measured on use-join): at the default 20 ms every `setTimeout(0)` waits up to 20 ms, and
  the cases got ~100 ms slower each (1.65 s for the file); at 1 ms they cost what they did on real timers (1.1 s).
- **A jump RTL's `waitFor` could take itself** (a `jest` global so it takes its fake-timer path, or an `until()` loop
  in place of every `waitFor`/`findBy`): not taken. The first is undocumented under Vitest; the second rewrites
  every wait in 94 cases. Measured, the remaining real time is the polling of `waitFor` (~50 ms per unmet check),
  which the old run paid too.
- **The short limits keep their window:** `idle(…, SHORT_WAIT_MS + 1500)` becomes `pass(SHORT_WAIT_MS)` then
  `idle(…, 1500)` (the same 1.9 s from the tap), `findBy…({ timeout: 3000 })` after a limit becomes
  `pass(limit)` + 1.5 s, M6's `idle(again, 3000)` becomes `pass(1500)` + `idle(again, 1500)` (the same 3 s).
- **A jump is taken in steps** (`pass(ms)`: 10 ms of fake time per step, each step yields to real I/O), so an answer the
  mock gives "at once" lands within a step, as it does in real time, and a jump never crosses a deadline while an
  unheld request is still on its way. The minute cases keep one jump per wait (58 s in 10 ms steps would take seconds).
- **The minute cases** stop calling `vi.useFakeTimers` mid-test: a second install drops the first clock's pending
  timers. They use the file's fake clock, installed before the screen renders.
- **The afterEach's 30 ms** stays a wait the auto-advance drives (about 30 ms real), before real timers come back: it
  lets requests already on their way land before `mock.reset()` (the file's comment: a late poll must not reach the
  next test's mock). Real timers return after it, so the next test starts clean.
- **`vi.setConfig({ testTimeout: 20_000 })`** in kept-order: its reason (the real-time latch) goes. Measured beside one
  `pnpm check`, the continuous-polling cases ("1a/1c … during the polling") take 1.7 s (0.3 s alone, a 5× slowdown),
  so two lanes' checks at once could bring them near Vitest's 5 s, the failure the owner's fairness fold-in fixes. It
  becomes a 15 s ceiling with that reason: a limit, never a wait, so it costs nothing when the cases are fast.
- **Which F04b Q8 sleeps are in these two files:** `kept-order.test.tsx` has `pastLatch` and `sleep`;
  `use-join.test.tsx` has no `pastLatch` (its waits are `answer()`/`flush()`'s 5 ms and the 1 s `Retry-After`).
  `join.test.tsx`, `money-actions.test.tsx`, `topup-sheet.test.tsx` and `refresh-handover.test.tsx` keep theirs: a
  follow-up row (the owner limited F20d to two files). `fairness.test.tsx` keeps its `pastLatch` too (only its
  timeout is in scope).
- **Spec fixes (the lead's scope, made in the spec):** `owns:` adds `fairness.test.tsx` and "Out" says so; size M
  (~1.5 h), as README says; "Read first" pointed at F04a's report, which doesn't exist: Q7 is in
  `docs/tasks/F04/report.md`.
- **Assumption:** the fairness per-test timeout is 15 s (`it(name, fn, 15_000)`): ≈ 2.9 s alone, 5.7–6.9 s beside
  another lane's uncached check (F20a's measurements), so 15 s leaves twice the worst seen.

## Design
No contract operation, query hook, MSW handler, fixture, component, route, i18n key or ETB amount changes: test code
only.

- `kept-order.test.tsx`
  - `beforeEach`: `vi.useFakeTimers({ shouldAdvanceTime: true })`; the existing `afterEach` ends with
    `vi.useRealTimers()` before `mock.reset()`.
  - `pass(ms)`: `act(() => vi.advanceTimersByTimeAsync(step))` until `ms` has gone by. `sleep` → `pass`;
    `pastLatch()` → `pass(TAP_LATCH_MS + 50)`.
  - The short limits (`SHORT_WAIT_MS`, M6's 1.5 s) are crossed by `pass(limit)` once the held request is out, then
    `idle(…, 1500)` (or a 1.5 s `findBy`) checks the button is usable, in the same window as before.
  - The minute cases: the mid-test `vi.useFakeTimers` and their `afterEach` go; their single jump is renamed `jump`.
- `use-join.test.tsx`
  - `beforeEach`/`afterEach` as above; `answer()` and `flush()` jump 5 ms of fake time instead of sleeping.
  - The 429 case: instead of a 3 s real `waitFor`, the fake clock goes to 50 ms before the `Retry-After` (no resend
    yet), then 100 ms on (the resend). One jump each: this file has no MSW, every answer is the test's own.
- `fairness.test.tsx`: the one case gets a 15 s timeout.

**Deliberate breaks** (temporary edits to the code under test, run, shown in report.md, reverted, never committed):
| # | Site | Break | Cases expected to catch it |
| --- | --- | --- | --- |
| D1 | `detail-screen.tsx:410` A4b's top-up, the limit from the tap | `maxWaitMs * 10` | 3a before the sheet (wallet read, create), 3a balance never loaded, 3a bridge never loads, 3a /me before a top-up, M6, the minute from the tap (create, wallet read) |
| D2 | `detail-screen.tsx:364` Check again, the limit from the tap | `maxWaitMs * 10` | 3a the check / its wallet read never answers, the minute from the tap (the check) |
| D3 | `use-topup.ts:144` the polls, the limit from the sheet's close | `maxWaitMs * 10` | 3a a poll never answers, the minute from the sheet's close |
| D4 | `use-join.ts:141` the join's wait for `/me` | `maxWaitMs * 10` | 5f /me never answers before a join |
| L1 | `use-tap-latch.ts:37` the latch's timer | `TAP_LATCH_MS * 3` (longer than `pastLatch`) | every case that taps after `pastLatch` |
| L2 | `use-tap-latch.ts:34` the latch | never latches | 2h two taps in one batch (it didn't, on main either: 2h is held by the kept create; see report "Tests proven" L2) |
| R1 | `use-join.ts:208` the 429's resend | `Retry-After` × 0 and × 2 | use-join's 429 case |

Idempotency keys, money and the server-is-right rules are untouched: every key, amount and "nothing sent" assertion
stays as it is.

## Screens and states
None (no screen changes; `frames: []`).

## Files
- `apps/miniapp/src/features/topup/kept-order.test.tsx`: fake timers, `pass()`, the waits above.
- `apps/miniapp/src/features/join/use-join.test.tsx`: fake timers, `answer()`/`flush()`, the 429 case.
- `apps/miniapp/src/features/fairness/fairness.test.tsx`: a 15 s timeout on "the bid log pages on…" (the owner's
  fold-in; added to the spec's `owns:`).
- `docs/tasks/F20d/spec.md` (status, `owns:`), `plan.md`, `report.md`.

## Acceptance criteria → tests
| AC | Test / command | How it proves it |
| --- | --- | --- |
| 1 | `pnpm vitest run src/features/topup/kept-order.test.tsx` before and after | the case count (87 = 87) and run time before/after in report.md |
| 1 | every kept-order case on the file's fake clock (`beforeEach`) | no real sleep left: `rg "setTimeout\(resolve" kept-order.test.tsx` finds only the afterEach's auto-advanced 30 ms |
| 1 | deliberate breaks D1–D4, L1, L2 (table above; report "Tests proven") | each break turns the cases that rely on it red; restored, green |
| 1 | case names before/after (verbose reporter, sorted) | the same 87 names |
| 2 | `pnpm vitest run src/features/join/use-join.test.tsx` before and after | the same 7 names, run time before/after; no `setTimeout` left in the file |
| 2 | "a join waiting out a 429's Retry-After keeps its key…" | no resend 50 ms before the `Retry-After`, one by 50 ms after; break R1 (× 0 and × 2) → fails |
| 3 | `pnpm check` | passes (record the summary) |
| owner | `fairness.test.tsx` › "the bid log pages on…" | passes with its own 15 s timeout; BACKLOG "From F20a" row ticked in report.md |

## Risks
- **Money (cases lost or weakened):** the case count is compared before/after per file, and every `expect` stays;
  money-reviewer checks no join or kept-order case is lost. A jump could cross a deadline while an answer is still on
  its way and pass for the wrong reason: jumps go in 10 ms steps, and the deliberate breaks show each deadline still
  decides its cases.
- **"Nothing happens" checks that stop waiting long enough:** a 100 ms real sleep let a wrong request reach the mock;
  a jump must too. The steps yield to real I/O; the latch and deadline breaks show the negative checks still catch.
- **Flakiness under two lanes' load:** `waitFor` still polls in real time; run each file three times, and once beside a
  full `pnpm check`.
- **Merge with lane B's F22a** (lead): no file overlap, but kept-order runs on the mocks F22a moves
  (`setupMockServer`, `mock.db.topups`, `topupPendingPolls`): whichever merges second runs kept-order again after
  merging `main`.
- **Live/clock, privacy, accessibility, bundle:** not touched (tests only).

## Out of scope
- `welcome.test.tsx`'s fake-timer helper (F02c Q2) → F33.
- The `pastLatch` sleeps in `join.test.tsx`, `money-actions.test.tsx`, `topup-sheet.test.tsx`,
  `refresh-handover.test.tsx` and `fairness.test.tsx` (follow-up row).
- Any app code; the rest of F04f.
- A shared fake-timer helper in `src/test/` (outside `owns:`): the helpers stay in each file.

## Sub-tasks
None: one approach serves both files.
