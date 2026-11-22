---
id: F05e
title: "Follow-up to F05d: refresh rules and sign-in limit (safe core)"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F02e, F05c, F04c, F04d]
frames: []
touches_money: true # true → money-reviewer (one order and one charge through a hand-over)
touches_live: true # true → live-clock-reviewer (the ticket's timeout, the live room through a hand-over)
touches_ui: false # true → design-match + a11y-i18n (existing states only)
touches_api: true # true → contract-keeper (the contract's refresh rules, on 0.5.0)
touches_security: true # true → security-reviewer (refresh tokens, telebirr sign-ins)
---
# F05e — Settle what F05d's merge left open

**Design frames:** — (existing states: G1, G3, the sign-in error, C10)  
**Depends on:** F02e, F05c, F04c, F04d. Not F05d: it is merged (`7635d24`) but blocked, and this task resolves it.  
**Read first:** CLAUDE.md rules 2 and 5, docs/tasks/F05d/{spec,plan,report}.md (the finding ids below are its ids),
contracts/openapi.yaml 0.5.0 (Sessions; `POST /auth/refresh`, `POST /auth/telebirr`, `POST /live/ticket`),
`apps/miniapp/src/lib/session.ts`, `packages/live/src/client.ts` (`connect`)

## Goal
F05d was merged although its review failed. A failed refresh can now reset the screen and blank the live room
through a new telebirr sign-in (L3), again and again without a limit (SEC3). Both are regressions against
`e81543f`. A bad 2xx can replay a used refresh token or store a broken session (C1), and a slow token can still
show a false offline (L1). After this task F05d's acceptance criteria are met or re-decided by the user, so F06
doesn't inherit them.

## Scope
- "Spend it, defer login", put to the user again at the plan gate with its real cost (L3).
- SEC3, C1 and L1, and the test gaps S1, S2 and S4: each with a test seen failing first.
- A triage of every minor finding and note in F05d's report.
- The money behaviour stays: one order and one charge through a hand-over.
- F05d's status, report and the docs that repeat its rules are corrected.

Out (do not build here):
- A contract sync (stays 0.5.0).
- F04e (top-up and join leftovers, and request 014's part B).
- The live room's screens (F06).
- The telebirr bridge itself (F02b's follow-up "telebirr bridge names").
- A timeout for every other API request (F01b's follow-up).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. What a failed refresh does to the session, the screen and the live room is what the user decides at this task's
   plan gate, and a test shows it (L3).
2. Failed refreshes can't cause telebirr sign-ins without a limit: ten in a row stay within the limit approved at
   the plan gate (SEC3).
3. A 2xx from `POST /auth/refresh` or `POST /auth/telebirr` without a valid session is never adopted or stored, and
   never makes a spent refresh token sendable again, reloads included (C1; F05d AC 2).
4. Token work that ends at any time, 7–10 s included, doesn't turn a working network into `offline`. A ticket
   request with no answer is still abandoned after 10 s without session work, also through the app (L1, S2;
   F05d AC 3).
5. Tests pin 20 s and 60 s as literals, and the `a bare 500` test again asserts what was sent and the code
   (S1, S4; F05d AC 1 and 5).
6. One order and one charge through a hand-over: the merge probe's money cases pass, and F02d D9, F02e E6 and
   F05c's teardown hold (F05d AC 4).
7. Every minor finding and note in F05d's report has a decision, and F05d's status is corrected.
8. `pnpm verify` passes; size-limit figures are recorded.

## Notes
- 2026-11-22: created from the user's brief after F05d's merge. Contract stays 0.5.0. One review pass, no new review
  for a bug fix (the user's rule). No push, merge or sync without the user's yes.
- 2026-11-22, plan gate: the user re-decided "defer login" as "reset after sign-in" (spend the token, keep the screen
  until the sign-in answers, then hand over), limited automatic sign-ins to 3 in 15 minutes, and approved the plan.
- 2026-11-22, review: **blocked, do not merge** (a second payable top-up order; see report.md). Waiting for the user's scope.
- 2026-11-22, the user chose **"Safe core"**: the blocker is fixed by undoing "reset after sign-in", SEC4, C4 and the
  timer change. AC 1 and AC 4's L1 move to F05f, which F06 waits for. Done in that scope; see report.md.
