# F05f — report

## Review brief

- **Diff:** `git diff main...HEAD`. One fix: L1, a false `offline` when token work falls inside the ticket's 10 s.
- **How:** `session.onWork()` says when work begins (`apps/miniapp/src/lib/session.ts`), `live.tsx` wires it, and
  `packages/live/src/client.ts` `connect()` keeps one timer: 10 s after the latest work, 20 s idle in all.
- **Risk:** a timer or listener outliving its attempt, a missed or re-entrant notification, a hung ticket kept alive.
- **The user's decisions:** L3, SEC4, C4 and CK1 are accepted as on main, and a three-reviewer pass.

## What changed

- A ticket waits for token work of any length, then has a fresh 10 s. A hung one still ends at 10 s.
- A late timer's delay isn't counted as network time.
- A throwing work listener can't break the single refresh.
- No money, identity timing, request, storage, copy, route, contract or dependency change.
- F05d is done and F06 is unblocked.

## Self-review

- **Server is right, money, idempotency:** no state, amount, request or key changes; `onWork` publishes nothing.
- **Clock:** no countdown. A timeout, with idle time from `performance.now()`.
- **Async tests:** literal times, 1 ms either side of each bound; fake timers.
- **Export, boundaries, copy, privacy:** no import, route, string or storage change. The one new log has an error's
  name only.

## Automated gate

| Check | Result |
| --- | --- |
| `pnpm verify` in the repo (`5cd1823`) | **FAIL, exit 1:** the two `live-socket.spec.ts` tests read connections 3.5 h and 1.6 h old from the long-running fake live server on :4175 |
| `pnpm verify` on `0f227e4` in a copy, only port literals changed, fresh server | **PASS, exit 0:** 1,938 unit tests (miniapp 582, live 170, ui 427, api 425, core-ts 140 with the golden CSVs, root 113, config 47, i18n 19, telebirr 15), 406 browser tests and axe, no retries |
| size-limit (300 kB) | `/drop` 262.77 kB (main 262.59), `/` 255.95 (255.76), `/welcome` 246.90 (246.72) |

## Acceptance criteria

| AC | Status | Evidence |
| --- | --- | --- |
| 1 L1 | MET | `client` "the ticket timeout is told when session work begins"; `token-wait` "a slow 401 … live, never offline" |
| 2 | MET | L3, SEC4, C4 and CK1 accepted by the user at the plan gate |
| 3 money | MET | `refresh-handover.test.tsx` unchanged and passing |
| 4 | MET | F05d `done`; F06's dependencies are done once this merges |

## Tests proven

| Tests | Seen failing on |
| --- | --- |
| 16 client and 3 app cases for L1 | main's code |
| the late timer (3 cases), a throwing listener | the reviewed code `5cd1823` |
| every guard | 18 mutations, each caught |

## Screens

None: no new state.

## Review findings

One pass on `4836bec`: spec FAIL, live-clock FAIL, quality PASS. The fixes in `0f227e4` weren't re-reviewed (the
user's rule).

| Id | Reviewer | Severity | Summary | Decision |
| --- | --- | --- | --- | --- |
| S-1, L1-R1 | spec, live-clock | MAJOR | a late timer's delay used up the resend's time: a false offline | fixed in 0f227e4, red then green |
| S-2 | spec, quality | MINOR | a false sentence in plan.md | corrected |
| Q1 | quality | MINOR | a throwing listener breaks single-flight | fixed in 0f227e4, red then green |
| Q2 | quality | MINOR | four mutants survived | four tests; all caught |
| Q3 | quality | MINOR | one unexplained failure of a `token-wait` test in 37 runs | Gaps |

## Deviations from the design

design-spec §6 and §1.3: one failed refresh still resets the live room through a telebirr sign-in (L3). Accepted by
the user, limited to 3 in 15 minutes.

## Contract requests

None new. 010 (amended by F05e) still has to be sent.

## Gaps

- The repo's own `pnpm verify` is red while a long-running fake live server holds :4175.
- `token-wait` "a hung resend …" failed once for the quality reviewer and didn't reproduce (older fake-timer harness).
- The order of timers and responses after a real WebView's thaw is untested (F12).

## Follow-ups

- The e2e fix: a run id in `scopeFor()` (`e2e/live.ts`).
- F04e part B, then SEC4 and C4 can be fixed safely. C4 departs from contract 0.5.0's "after that delay".
