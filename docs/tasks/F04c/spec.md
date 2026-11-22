---
id: F04c
title: "Fix: a money action belongs to its tap — join, top-up, hand-over, Back"
status: blocked # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04b, F02e]
frames: []
touches_money: true # true → money-reviewer (join, top-up, idempotency keys)
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n (existing states only, no copy)
touches_api: true # true → contract-keeper (idempotency, the top-up operations)
touches_security: true # true → security-reviewer (requests across identities)
---
# F04c — A money action belongs to its tap

**Design frames:** — (existing states of A3, A4, A4b)  
**Depends on:** F04b (join and top-up), F02e (identities and the keyed remount)  
**Read first:** CLAUDE.md rules 2 and 5, contracts/openapi.yaml (Idempotency-Key, registrations, top-ups),
docs/tasks/F04b/plan.md (G3, decisions 4–6), `apps/miniapp/src/features/{drop,join,topup}/`

## Goal
Main can charge an entry fee to the next identity and let telebirr take one top-up twice (found by F05d's review,
reproduced on main `f791860`). After this task a money action belongs to the identity and the screen that were
tapped: it is never sent for someone else, a top-up that may still be paid is never forgotten, and a join that may
have been charged is never reported as refused.

## Scope
- Every write that exists today (join, top-up, the two preference switches, consent, language) is sent only as the
  identity whose screen was tapped, automatic resends and continuations included.
- A top-up order is kept from before telebirr's sheet opens, and one top-up runs at a time.
- The join keeps its key, and says "couldn't confirm", when its outcome may be a charge.
- The docs that claim these cases were already safe are corrected.

Out (do not build here):
- B2–B4, resuming a top-up's follow-up after a reload, and protection across an app restart (F07).
- Bids (F06: a note only). The session's refresh rules (F05d). A contract sync.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. No request of a user's write (first send, automatic resend, poll, continuation) is sent with another identity's
   token, and telebirr's sheet never opens for an order of a previous identity.
2. At most one top-up order that telebirr may pay, per tab: kept before the sheet opens, through Back, a hand-over,
   a reload and refused storage (until a reload). It is released only by PAID, FAILED, EXPIRED, a 404, or a
   cancelled sheet after its one poll (F04b G3). While one runs, no other can start.
3. A screen that is gone starts nothing new: no order, no sheet, no join.
4. A join whose outcome may be a charge keeps its key and is never shown as refused. Nothing joins by itself after
   a hand-over.
5. The normal flows are unchanged: the existing suites pass, except the one storage test named in the plan.
6. `pnpm verify` passes; size-limit within budget (figure recorded).

## Notes
- 2026-11-22: created at the user's decision "Fix main first" after F05d's review. Built from main `f791860`.
- 2026-11-22: **blocked, do not merge.** The review of `cf097ca` found regressions and three blockers (report.md).
  Waiting for the user: split the top-up half into F04d, or fix all of it here.
