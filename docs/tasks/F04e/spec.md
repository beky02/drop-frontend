---
id: F04e
title: "Follow-up to F04d: the join's keys and the session's resend"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04d]
frames: [] # no screen changes (G3's wrap went to F04f, G4's copy to F04g)
touches_money: true # true → money-reviewer (the join's key and open sends)
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n (flip back if a join state's rendering changes)
touches_api: true # true → contract-keeper (request 020)
touches_security: true # true → security-reviewer (the resend after a deadline, storage, the session's listeners)
---
# F04e — The join's keys and the session's resend

**Design frames:** none (no screen changes)  
**Depends on:** F04d.  
**Contract:** 0.12.1 here; drop-backend main is 0.12.2 (not synced), whose join text answers half of A10.  
**Read first:** CLAUDE.md rules 2 and 5, docs/tasks/F04d/report.md (Review findings: the ids below are its ids),
docs/tasks/F04d/plan.md (Q7 and F04c's probes), `contracts/openapi.yaml` `POST /drops/{dropId}/registrations` and the
Idempotency-Key rule.

## Goal
F04d closed the double top-up through Back, a hand-over, a reload and failing storage, on contract 0.5.0. Its one
review pass left minor gaps in the join's key and the session's 401 resend. This task closes them: the join never
mints or writes over a kept key or open send it couldn't read, a send waiting for its token or leaving after its key's
201 can't lose or reopen that key, and a request whose deadline aborted it is never sent again after a refresh.

**Split at the plan gate (25 Nov 2026).** Part A's second half (A4, A5, A11, A13, A14, F01b M4) is
[F04f](../F04f/spec.md). Part B (B1–B5) and A3 are [F04g](../F04g/spec.md), blocked on request 014. **Until F04g is
done, real top-ups aren't cleared.** A6 was done by F07b. A12 is its own later task (BACKLOG §4, with moving A4b onto
`use-topup-flow.ts`).

## Scope
| # | From | Severity | What is wrong | Fix to consider |
| --- | --- | --- | --- | --- |
| A1 | money-7, security-1 | MINOR, money | after a reload, one failed `sessionStorage` read makes the join mint a new key over the kept one and forget its open sends (as before F04d; 200 ALREADY_JOINED prevents a second charge) | never write or mint over a value that couldn't be read |
| A2 | security-2 | MINOR | a 401's resend can leave after the deadline aborted it: `request.clone()` can lose the signal (seen on Node, not in Chromium 159) | in `lib/session.ts`, don't resend when `request.signal.aborted` |
| A7 | F04d Q7 | MINOR | join fuzzer: a key kept after its own 201, a key replaced during a token wait, a known charge shown refused | a test per rule, then fix |
| A8 | F04d Q7, N5 | MINOR | a 422 while a send is open keeps the key for the tab, so that join can be stuck | **decided by the owner, 25 Nov 2026: keep as is** (F04c J20). No code change |
| A9 | F04d Q7, N6 | MINOR | a 401 whose refresh got no answer hides a later real refusal as "couldn't confirm" | **decided by the owner, 25 Nov 2026: keep conservative.** No code change |
| A10 | contract-5 | MINOR | the contract doesn't say what a repeat of a key gets while the first is still running, which the deadline now makes likely | **the owner said yes, 25 Nov 2026:** request 020 for `POST /wallet/topups` (0.12.2's join text answers the join), linked in report.md |
| Q6 | F05e Q6 (BACKLOG) | MINOR | a session listener that throws skips the others | catch per listener, as the work listeners do |

Moved out at the gate: A4, A5, A11, A13, A14 → F04f · A3, B1–B5 → F04g · A6 done by F07b · A12 its own task.

Out (do not build here):
- A deadline on the join's own request: the user decided against it (F04d Q6).
- F04d's accepted regressions W1–W3 and W5–W9.
- `retry()` during a refresh (F05e Q5): its only caller isn't on screen then (BACKLOG).
- A contract sync (0.12.2): its own task.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. A1, A2, A7 (one test per rule, three) and Q6: each has a test that fails on the code before this task and passes
   after it.
2. A8 and A9 are recorded as decided (kept). A10 is request 020 in `docs/contract-requests/`, linked in report.md under
   "Contract requests".
3. `pnpm verify` passes, and F04d's suites still pass. The join fuzzer and security's sweep are replayed on the final
   code (outside the repo), with what they find recorded.

## Notes
- **Review limit (the user, 22 Nov 2026):** "lets limit the review time, lets no do a new review for a bug fix". One
  review pass; each fix is proven by its test failing first.
- F04d's fixes after `f5229fa` had no re-review for that reason, money's two blockers included. Read them critically
  when touching that code.
- The reviewers' probe files and F04c's are in the F04d session's notes folder (`F04c-probes/`, `F04d-probes/`),
  outside the repo, as `.txt`. Money's top-up matrix and F04c's differential go with F04g.
