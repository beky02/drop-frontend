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

## Review findings
Panel on `35cdfe0`: spec-verifier PASS, quality-reviewer PASS, money-reviewer PASS. No BLOCKER or MAJOR. Fixes in
`42e6b56`, not re-reviewed (MINOR only); each proven below.

| id | reviewer | severity | summary | decision |
| --- | --- | --- | --- | --- |
| Q1 | quality | MINOR | use-join 429 case: `resendAt` read from a clock that moves with real time; two `waitFor`s before the jump poll in real time, so a slow run could see the resend early or pass a negative tick | fixed in `42e6b56`: `flush()` + `expect` instead of the `waitFor`s, and `expect(left).toBeGreaterThan(50)` before the jump. Proof: green 3/3; R1 ×0 red (now at the "2 sends" check), R1' ×2 red (no resend 50 ms after) |
| Q2 | quality | MINOR | `pass` means a single jump in use-join and a stepped one in kept-order; `answer()` and `flush()` wrote the jump two ways | fixed in `42e6b56`: use-join's helper is `jump`, used by both |
| Q3 | quality | MINOR | the minute cases' comment promised "nothing … is on its way" | fixed in `42e6b56`: it says only what the single jump gives (the limit counts from the tap) |
| Q4 | quality | MINOR (older than F20d) | 5f "/me never answers": "not resent by itself for another limit" was checked at the first limit, so a resend one limit later was invisible | fixed in `42e6b56`: `pass(SHORT_WAIT_MS)` before the check. Proof: break "the join resends `/me` one limit after its NotSent" (`use-join.ts` onError, temporary) → red with the fix ("length 1 but got 2"), green on the file before it (`4af0256`'s) |
| M1 | money | MINOR | "nothing more was sent" checks get far fewer real I/O turns than on real timers (5–15 steps for 50–150 ms); only 5f's is proven by a break | measured, no change: N1 with 5f's `pass(100)` cut to `pass(1)` (a single step) is still red 3/3, at the negative check (line 1053). A wrong request one MSW round trip deep lands within one step; the smallest such check (`pass(50)`) has five |
| S1 | spec | MINOR | the BACKLOG "From F20a" row isn't ticked in the report yet | done: Acceptance criteria "owner" row and Follow-ups below (for the PM to tick in BACKLOG.md) |
| S2 | spec | MINOR | F22a is on main: kept-order not yet run on its mocks | done: main merged (`6ccd879`), the three files 117/117 twice, then `pnpm verify` below |
| S3 | spec | MINOR | the plan's L2 row expected 2h to catch it | fixed in `42e6b56`: the row points to the report |

Notes (no decision needed):
- M6's `if (isBusy(again)) expect(label(again))…` is conditional (older than F20d); on the fake clock "again" arrives
  ~1.1 s after the tap, inside its 1.5 s limit, so the branch runs (spec, money).
- The breaks' raw output lives only in the session scratchpad; the Tests proven table is the record (money).
- L2: whether `Button.test.tsx` covering the latch's existence satisfies AC1's "per latch": the latch kept-order relies
  on (that it ends) is L1's (spec, quality).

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
| Two runs at once | each 117 green in 11.5 s (no slowdown; the 5× above comes from a full check's many workers) | the three files twice in parallel, on `35cdfe0` |
| After the fixes and main merged | the three files 117/117 twice (11.3 s, 11.0 s) on F22a's moved mocks | on `6ccd879` (main `fb13941` merged) |
| **Final `pnpm verify`** | **PASS** (exit 0, 5m37s) on `6ccd879`: check (30 tasks; miniapp 54 files / 1063 tests, api 1263, ui 501, live 222, core-ts 164 with the golden CSVs, config 57, i18n 19, telebirr 15; root 147), i18n keys, contract types, Prettier, static export (source and out), build, size (unchanged: /drop/live 279.55 kB largest, /drop 273.77, /drop/wait 271.56; limit 300), Playwright 14 + 801 + 2 passed, no retries | `pnpm verify` |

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

## Acceptance criteria
| AC | Status | Evidence |
| --- | --- | --- |
| 1 | PASS | kept-order on fake timers from `beforeEach`; 87 = 87 case names (sorted diff: none); Σ 170.1 s → 10.3–10.7 s (3 runs); breaks D1–D4 and L1 red, restored green (Tests proven); L2 shows the latch was never what held 2h (main's file too); N1 shows a stepped jump still lets a late wrong request show, down to a single step (M1); Q4's break shows 5f now sees a resend one limit later |
| 2 | PASS | use-join: no `setTimeout` left (`rg`); `answer()`/`flush()` jump 5 ms; the 429 case bounded on both sides of its `Retry-After`, with no `waitFor` before it (Q1); 7 = 7 names; Σ 2.0 s → 1.1 s; R1 (×0) and R1' (×2) red before and after Q1 |
| 3 | PASS | `pnpm check` on `32ca44e` (miniapp 1063 tests), and the final `pnpm verify` on `6ccd879` (Automated gate) |
| owner | PASS | fairness "the bid log pages on…" has its own 15 s timeout (`32ca44e`); 2.7 s alone, 3.2 s beside a check. BACKLOG "From F20a" row ("Before two lanes run an uncached `pnpm check` at once…"): **done here**, for the PM to tick |

## Screens
None: no screen changes (`frames: []`).

## Gaps
- `waitFor`'s own polling still runs in real time (about 50 ms per unmet check); that is most of what is left of the
  10 s. Taking it out means a jest global for Testing Library or a loop in place of every `waitFor`/`findBy`: not done
  (plan).
- Two lanes' full checks at once were not measured (one check beside the three files was, and two runs of the files in
  parallel): the 15 s ceilings in kept-order and fairness are the margin.
- The review fixes (`42e6b56`) were not re-reviewed (MINOR only); each is proven by its break or rerun above.
- The breaks run against the converted files on this branch; on main's real-time files only L2, N1 and the dropped 1f
  break were compared.

## What changed
- `kept-order.test.tsx` (87 cases) runs on fake timers that follow real time: about 170 s → 10.5 s of every uncached
  `pnpm check`; each wait it slept through is a stepped jump of the fake clock.
- `use-join.test.tsx` (7 cases) has no real-time wait left, and its 429 case now bounds the resend on both sides of the
  `Retry-After`.
- `fairness.test.tsx` › "the bid log pages on…" has its own 15 s timeout (the owner's fold-in).
- No app code, contract, MSW handler, screen or bundle change.

## Deviations from the design
None (no screens).

## Contract requests
None.

## Follow-ups
- **For the PM's board (BACKLOG.md):** tick "From F20a" › "Before two lanes run an uncached `pnpm check` at once:
  `fairness.test.tsx` › 'the bid log pages on…'" (done here, `32ca44e`); rewrite the F04f row "fake timers next to
  A11": the F20d part is done, the rest stays (next bullet, and `welcome.test.tsx` → F33); F04f's A11 → done by F20d.
- The `pastLatch` sleeps in `join.test.tsx`, `money-actions.test.tsx`, `topup-sheet.test.tsx`,
  `refresh-handover.test.tsx` (F04b Q8) and `fairness.test.tsx`: the same `pass()` approach (the rest of the F04f row).
- A shared fake-timer helper in `src/test/` (`pass()`), once a second file needs it.
- The PM's `docs/v2/plan.md` rows: §1 F20a's title still lists fake timers, §1/§2 have no F20d, §4's "F04f | A11"
  row → F20d (the lead's scope).
