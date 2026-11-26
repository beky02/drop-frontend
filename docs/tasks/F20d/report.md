# F20d — report

## Review brief
- **What changed (test code only, no app code):**
  - `apps/miniapp/src/features/topup/kept-order.test.tsx`: the file runs on fake timers that also follow real time
    (`vi.useFakeTimers({ shouldAdvanceTime: true, advanceTimeDelta: 1 })` from `beforeEach`, real timers back at the
    end of the existing `afterEach`). `sleep`/`pastLatch` became `pass(ms)`, a jump of the fake clock in 10 ms steps
    with a turn of real I/O each. The short limits (`SHORT_WAIT_MS`, M6's 1.5 s) are crossed by `pass(limit)`, then
    checked in the same window as before. The minute cases lose their mid-test `vi.useFakeTimers` (it dropped the
    first clock's timers) and keep one jump per wait (`jump`). `vi.setConfig({ testTimeout: 20_000 })` becomes a
    15 s ceiling with a new reason (the polling cases slow 5× beside a `pnpm check`), never a wait.
  - `apps/miniapp/src/features/join/use-join.test.tsx`: the same fake timers; `answer()`/`flush()` jump 5 ms instead
    of sleeping; the 429 case checks no resend 50 ms before the `Retry-After` and one by 50 ms after.
  - `apps/miniapp/src/features/fairness/fairness.test.tsx`: "the bid log pages on…" gets its own 15 s timeout (the
    owner's fold-in, BACKLOG "From F20a").
- **Where the risk is (money):** a case that passes vacuously on fake timers (a jump past a limit with an answer still
  on its way, or a "nothing more was sent" check that stops waiting too early). Guards: the same case names before and
  after, every `expect` kept, and one deliberate break per deadline and the latch shown red (below).
- **The owner's decisions:** start now; fold in the fairness timeout (PM's start message, 26 Nov 2026).
- **Not done:** the `pastLatch` sleeps in the other four join/top-up test files (F04b Q8) and `welcome.test.tsx` (F33);
  no app code; no shared helper in `src/test/`.

## Automated gate
Lean gate before review (docs/v2/plan.md §4), on `4af0256` (lane B's F22a session was working during the first
measurements and idle later; noted per run).

| Check | Result | Command / evidence |
| --- | --- | --- |
| Run time, before | kept-order 87 cases, Σ 170.1 s; use-join 7 cases, Σ 2.0 s (the 429 case 1.1 s); fairness "bid log" 2.8 s; 3 files 171.7 s, wall 2m54 (19 s CPU) | `pnpm vitest run` the three files on main 914e192, lane B working |
| Run time, after (×3) | kept-order Σ 10.7 / 10.3 / 10.4 s (max 0.47 s); use-join Σ 1.08 / 1.10 / 1.08 s; 3 files 11.6 / 11.3 / 11.0 s | the same command on `32ca44e`, 3 runs, all 117 green |
| Beside a full `pnpm check` | 117 green in 17.7 s; slowest: fairness "bid log" 3.2 s, "1c/1a … during the polling" 1.7 s | the three files while `pnpm check` ran |
| Cases kept | the same 117 names before and after (`diff` of the sorted verbose lists: none) | kept-order 87 = 87, use-join 7 = 7, fairness 23 = 23 |
| `pnpm check` | PASS: miniapp 54 files, 1063 tests, 84.6 s (176.8 s on main's cached run), with the three files run beside it | `pnpm check` |
| `pnpm build` | PASS (2 tasks, uncached) | `pnpm build` |
| `pnpm size` | PASS, unchanged: /drop/live 279.55 kB (largest), /drop 273.77, /drop/wait 271.55, /claim 265.61, /drop/result 265.99, /settings/fairness 265.53, /settings/limits 264.6, /settings 263.9, /settings/how 258.35, /welcome 256.42, /settings/help 252.49, /practice 252.47, /wallet 252.45 (limit 300) | `pnpm size` |
| Area e2e | n/a: no screen changes (`frames: []`, `touches_ui: false`) | none |

## Tests proven
Each break was a temporary edit to the code under test (never committed), run against the converted file, then
restored (`git checkout`; `git status` clean of app files after each). Script and raw output: the session's
scratchpad, `breaks.sh`.

| # | Break (site) | Run | Result |
| --- | --- | --- | --- |
| D1 | A4b's top-up limit from the tap ×10 (`detail-screen.tsx:410`) | kept-order, whole file | 8 failed / 79 passed: 3a the wallet read and the create before the sheet, 3a the balance never loaded, 3a the bridge never loads, 3a /me before a top-up, M6, the minute from the tap (create, wallet read) |
| D2 | Check again's limit from the tap ×10 (`detail-screen.tsx:364`) | kept-order, whole file | 3 failed / 84 passed: 3a the check and its wallet read never answer, the minute from the tap (the check) |
| D3 | the polls' limit from the sheet's close ×10 (`use-topup.ts:144`) | kept-order, whole file | 2 failed / 85 passed: 3a a poll never answers, the minute from the sheet's close |
| D4 | the join's wait for `/me` ×10 (`use-join.ts:141`) | kept-order, whole file | 1 failed / 86 passed: 5f /me never answers before a join |
| L1 | the latch's timer ×3, longer than `pastLatch`'s jump (`use-tap-latch.ts:37`) | kept-order, whole file | 71 failed / 16 passed: the latch runs on the fake clock and the jump is what frees it |
| L2 | no latch at all (`use-tap-latch.ts:34`) | kept-order, whole file | 87 passed. Main's real-time file too ("2h two taps in one batch" passes on main with this break): 2h's second tap is stopped by the kept create (`pending-topup.ts` `begin`), not by the latch. The latch's own test is `Button.test.tsx` › "a fast answer inside a double tap…". Not a lost case: nothing in kept-order ever depended on the latch being there, only on its being over |
| N1 | the join doesn't wait for `/me`: it leaves after one `/wallet` round trip through MSW (`use-join.ts:141`) | 5f "a join tapped before /me answers waits…" | fails at its `pass(100)` + "no join sent" check (line 1049), as main's real-time file does (its line 1030): a stepped jump leaves the mock's answers time to land, so a "nothing more was sent" check still sees a late wrong request |
| R1 | the 429's resend ignores `Retry-After` (×0) (`use-join.ts:208`) | use-join, the 429 case | fails: 3 sends, not 4, at the `Retry-After` |
| R1' | `Retry-After` doubled (×2) | use-join, the 429 case | fails: no resend 50 ms after the `Retry-After` (not run on main; its `waitFor` allowed 3 s, so a 2 s wait would fit) |

Two breaks tried for the negative checks and dropped: "PAID on Check again joins by itself after a wallet read" makes
2b and P1 fail at `findByRole(A4)` (the sheet never shows), before their checks, so it proves nothing about them;
"1f's tap let through the Button's `blocked` and `topUpAndJoin`'s `lowBusy`" passes on main's real-time file too (a
third guard holds).

## Self-review
- **Server is right / money / idempotency:** no app code changed. Every key, amount, "nothing sent" and "one sheet"
  assertion is as it was; the two `expect`s the diff removes are replaced by stronger ones (the 429's resend bounded
  on both sides of its `Retry-After`; NOT_STARTED within 1.5 s after the limit instead of 3 s from the tap).
- **Clock:** test clocks only. One install per test (`beforeEach`), real timers back in `afterEach` (kept-order: after
  the 30 ms wait, before `mock.reset()`); the minute cases no longer install a second clock mid-test.
- **New values:** `resendAt` (use-join 429 case) is read only there; `STEP_MS`/`pass`/`jump` only in kept-order.
- **Async tests:** each limit is crossed by a jump, then checked in the old window (D1–D4 red when stretched); each
  "nothing more happens" check waits a stepped jump that lets the mock answer (N1 red).
- **Real waits left:** `rg "setTimeout|sleep\("` finds only kept-order's afterEach 30 ms (auto-advanced, on purpose)
  and comments. `waitFor`'s own polling still runs in real time (as before).
- **Static export, boundaries, privacy, copy, screens:** not touched (three test files).
- **Docs:** plan.md's Files and AC table match the commits (`f98aae9`, `8c5beb6`, `32ca44e`).
