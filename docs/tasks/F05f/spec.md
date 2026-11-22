---
id: F05f
title: "Follow-up to F05e: screen reset after a failed refresh, false offline"
status: verifying # todo → in_progress → planned → verifying → done | blocked
depends_on: [F05e]
frames: []
touches_money: false # true → money-reviewer (narrowed at the plan gate: the identity's timing is not touched)
touches_live: true # true → live-clock-reviewer (the ticket's timeout)
touches_ui: false # true → design-match + a11y-i18n (existing states only)
touches_api: false # true → contract-keeper (narrowed at the plan gate: no API change)
touches_security: false # true → security-reviewer (narrowed at the plan gate: no token or sign-in change)
---
# F05f — What F05e's safe core left open

**Design frames:** — (C10, G3, the sign-in error)  
**Depends on:** F05e  
**Read first:** docs/tasks/F05e/report.md (the review findings: the ids below are its ids)

## Goal
Close what keeps F05d blocked and F06 waiting, without repeating F05e's money blocker. Keep it small: L1 alone is
about half an hour, and L3 can be accepted by the user instead of built.

## Scope
| # | What is wrong | Trap found by F05e |
| --- | --- | --- |
| L1 | a token that arrives at 7–10 s, or any refresh between a slow 401 and a slow resend, can show a false `offline` | sampling misses work under 1 s (LC1), and counting timer fires adds 9 s after a freeze (LC2): be told when work ends, and measure elapsed time |
| L3 | one failed refresh closes a healthy socket and resets the screen about 1 s later | never move the identity change later: a cancelled top-up's release and the pay sheet read it (money M1, M2). Ask the user to accept L3 first |
| SEC4 | a 401 already on its way starts the sign-in while offline | returning that 401 released a cancelled top-up's order (money M1 b) |
| C4 | an unused refresh token is resent before `Retry-After`, without limit | returning 401s during the wait released the order too |
| CK1 | a busy sign-in (429, 502, 503) shows the sign-in error | the user's decision |

Out (do not build here):
- F04e part B (whether a cancelled order is final: contract request 014). L3, SEC4 and C4 get easier after it.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. L1: session work of any length doesn't count as network time, and a hung ticket is abandoned at 10 s of elapsed
   time, also after a freeze.
2. L3, SEC4, C4 and CK1 are each fixed or accepted by the user.
3. `features/topup/refresh-handover.test.tsx` passes unchanged.
4. F05d's status is corrected and F06 is unblocked.

## Notes
- 2026-11-22, plan gate: the user accepted L3, SEC4, C4 and CK1 as they are on main; this task builds L1 only.
- 2026-11-22: created at the user's choice "Safe core" in F05e. Keep it short (the user: "should not take 2 hours").
