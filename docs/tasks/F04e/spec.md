---
id: F04e
title: "Follow-up to F04d: what its review left open in top-up and join"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04d]
frames: ["A4b", "G3", "G4"]
touches_money: true # true → money-reviewer (release rules, join keys)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n (G4's copy, G3's wrap)
touches_api: true # true → contract-keeper (requests 014, 007, a new one for in-flight repeats)
touches_security: true # true → security-reviewer (the resend after a deadline, storage)
---
# F04e — What F04d left open

**Design frames:** A4b, G3, G4  
**Depends on:** F04d. Part B also waits for drop-backend (request 014, B09e) and a contract sync.  
**Contract:** synced to 0.10.0 on 23 Nov 2026 (`contracts: sync 0.10.0`): read its changelog 0.7.0–0.9.1 for part B —
FAILED and EXPIRED aren't final, a replayed create's `telebirrPayload` can be null (today the app abandons that
key), `payableUntil` is server time, `notCreditedReason: BALANCE_CAP` means waiting.  
**Read first:** CLAUDE.md rules 2, 5 and 7, docs/tasks/F04d/report.md (Review findings: the ids below are its ids),
docs/tasks/F04d/plan.md (Q1–Q7, W1–W10), docs/contract-requests/014-topup-final-status.md

## Goal
F04d closed the double top-up through Back, a hand-over, a reload and failing storage, on contract 0.5.0. This task
closes what its one review pass found and didn't fix. **Until part B is done, real top-ups aren't cleared:** under
drop-backend's 0.7.0 a FAILED, EXPIRED or cancelled order can still be paid, and the app lets the user order again.

## Scope

### Part A — can start now
| # | From | Severity | What is wrong | Fix to consider |
| --- | --- | --- | --- | --- |
| A1 | money-7, security-1 | MINOR, money | after a reload, one failed `sessionStorage` read makes the join mint a new key over the kept one and forget its open sends (as before F04d; 200 ALREADY_JOINED prevents a second charge) | never write or mint over a value that couldn't be read |
| A2 | security-2 | MINOR | a 401's resend can leave after the deadline aborted it: `request.clone()` can lose the signal (seen on Node, not in Chromium 159) | in `lib/session.ts`, don't resend when `request.signal.aborted`. Coordinate with F05d, which edits that file |
| A3 | money-8 | MINOR | `bridge.pay` rejecting "unavailable" keeps an order whose payload never reached telebirr, so "Check again" waits for nothing | treat only that rejection as "never opened" |
| A4 | money, live note | MINOR, unprobed | the deadlines use `Date.now()`: a phone clock set back can stretch the minute | a monotonic clock for durations, or prove it can't |
| A5 | perf-2 | MINOR | a timed-out `GET /me` or `/wallet` isn't aborted and holds a connection | let the query functions in `packages/api` take the signal, and check every screen's cancel-on-unmount |
| A6 | perf-4 | MINOR | polls go on for an order another screen already released, and a 404 is asked every second | end the loop then. Pausing while hidden is F07's |
| A7 | F04d Q7 | MINOR | join fuzzer: a key kept after its own 201, a key replaced during a token wait, a known charge shown refused | a test per rule, then fix |
| A8 | F04d Q7, N5 | MINOR | a 422 while a send is open keeps the key for the tab, so that join can be stuck | conflicts with F04c's J20: ask at the plan gate |
| A9 | F04d Q7, N6 | MINOR | a 401 whose refresh got no answer hides a later real refusal as "couldn't confirm" | conservative on purpose: ask at the plan gate |
| A10 | contract-5 | MINOR | the contract doesn't say what a repeat of a key gets while the first is still running, which the deadline now makes likely | `/contract-request` for `POST /wallet/topups` and join, after the user's yes |
| A11 | quality-6 | MINOR | `kept-order.test.tsx` runs in real time, over two minutes of every `pnpm check` | fake timers for the latch and deadlines |
| A12 | quality-7 | MINOR | the top-up button's money logic lives in `detail-screen.tsx`, and "pending" means three things | `useTopupButton()` in `features/topup/`, consistent names, before F07 builds on it |
| A13 | design-3 | MINOR | "Wi-Fi" breaks across lines on G3 at 360 px | keep the word whole |
| A14 | contract-1 | MINOR | frontend-patterns says "no answer → keep" without the exception after a cancelled sheet | one line (ask before editing the skill) |

### Part B — blocked until request 014 is answered and the contract is synced
| # | From | Severity | What is wrong | Needs |
| --- | --- | --- | --- | --- |
| B1 | F04d R9, Q4 | **double payment under 0.7.0** | FAILED and EXPIRED release the order and G4's retry orders again | a final-status rule (014) |
| B2 | money-4, F04b G3 | **double payment under 0.7.0** | a cancelled sheet releases the order after one poll, also when that poll got no answer | 014's answer, confirmed with telebirr |
| B3 | 0.7.0 changelog | false copy about money | G4 says "You weren't charged" | the product owner's copy, am and en |
| B4 | W4, W10 | stuck user | an order whose sheet's answer was lost reads "Check again" for up to a day or longer, and a replayed create can open an expired sheet | `payableUntil`, and B09e's "reopen the pending order's sheet" |
| B5 | 0.7.0 | wrong next step | PAID with `notCreditedReason` goes on to the join and back to A4b | the synced field, and copy for the refund |

Out (do not build here):
- B2–B4 frames, the app restart, a second WebView, a deadline on telebirr's sheet, pausing while hidden, and "Leave
  drop" clearing the join's key (probes N2b, X4): all F07's.
- A deadline on the join's own request: the user decided against it (F04d Q6).
- F04d's accepted regressions W1–W3 and W5–W9.
- A contract sync: its own task, after B09e.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. A1–A7: each has a test that fails on the code before this task and passes after it.
2. A8–A10: decided by the user at the plan gate, and done or recorded as decided.
3. A11–A14: done, with the screen suite no weaker (every case kept, its breaks still caught).
4. B1–B2: no new order can start while an earlier one may still be paid, by the synced contract's own definition.
   Until then this criterion can't be met: split part B off at the plan gate rather than guessing.
5. B3–B5: the copy is the product owner's, in am and en, and no screen promises that no money was taken.
6. `pnpm verify` passes, and F04d's suites and adapted probes still pass.

## Notes
- **Review limit (the user, 22 Nov 2026):** "lets limit the review time, lets no do a new review for a bug fix". One
  review pass; each fix is proven by its test failing first.
- F04d's fixes after `f5229fa` had no re-review for that reason, money's two blockers included. Read them critically
  when touching that code.
- Not replayed on F04d's final code, so run them here first: money's fuzzer and matrix, security's sweep and random
  schedules, F04c's differential and two fuzz files.
- The reviewers' probe files and F04c's are in the F04d session's notes folder (`F04c-probes/`, `F04d-probes/`),
  outside the repo, as `.txt`.
