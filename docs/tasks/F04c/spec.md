---
id: F04c
title: "Fix: a write belongs to its tap — identity, and a join that may have charged"
status: done # todo → in_progress → planned → verifying → done | blocked
depends_on: [F04b, F02e]
frames: []
touches_money: true # true → money-reviewer (join, top-up, idempotency keys)
touches_live: false # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n (existing states only, no copy)
touches_api: true # true → contract-keeper (idempotency, the top-up operations)
touches_security: true # true → security-reviewer (requests across identities)
---
# F04c — A write belongs to its tap

**Design frames:** — (existing states of A3, A4, A4b)  
**Depends on:** F04b (join and top-up), F02e (identities and the keyed remount)  
**Read first:** CLAUDE.md rules 2 and 5, contracts/openapi.yaml (Idempotency-Key, registrations, top-ups),
docs/tasks/F04b/plan.md (G3, decisions 4–6), `apps/miniapp/src/features/{drop,join,topup}/`

## Goal
Main can charge an entry fee to the next identity (found by F05d's review, reproduced on main `f791860`). After this
task a write belongs to the identity that tapped: it is never sent for someone else, a handler whose screen is gone
doesn't go on to order or join, and a join that may have been charged keeps its key and is never reported as refused.

## Scope
- Every write that exists today (join, top-up, the two preference switches, consent, language) is sent only as the
  identity whose screen was tapped, automatic resends and continuations included.
- A previous identity's late answer doesn't change the next identity's consent, language or open join.
- The join remembers "may have charged" with its key.
- The docs that claim these cases were already safe are corrected.

Out (do not build here):
- **The double top-up (F04d):** when an order is kept and released, the lock across screens, the button's label and
  amount, the sheet after Back. Main's behaviour stays.
- B2–B4 and protection across an app restart (F07). Bids (F06). The session's refresh rules (F05d). A contract sync.

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. No request of a user's write (first send, automatic resend, poll, continuation) is sent with another identity's
   token, and telebirr's sheet never opens for an order of a previous identity.
2. A previous identity's late answer doesn't mark the next one consented or consent-required, set its language, or
   clear the key of a join it has sent.
3. A handler whose screen is gone, or whose identity handed over, doesn't go on to a new order or a join. (A create
   already sent may still open its sheet after Back, as on main: F04d.)
4. A join whose outcome may be a charge keeps its key, and an answer that says nothing about it (the contract's 401
   and 403, which run before the replay) is never shown as a refusal: on a resend, on "Try again", and on a new tap
   after Back or a reload.
5. No regression against main: the existing suites pass with no assertion changed, and the reviewers' money and
   security probes are worse than main on none.
6. `pnpm verify` passes; size-limit within budget (figure recorded).

## Notes
- 2026-11-22: created at the user's decision "Fix main first" after F05d's review. Built from main `f791860`.
- 2026-11-22: AC 4's wording narrowed to the contract's replay rule after round 2 (money M18): the other refusals run
  after the replay, so they do say the earlier send didn't charge, unless two sends race (F04d's note).
- 2026-11-22: the review of `cf097ca` found regressions and three blockers, all in the top-up half. **The user chose
  "Yes, split":** the identity and join fixes stay here; the top-up half is F04d.
- 2026-11-22: **done, with exceptions accepted by the user** ("Merge, accept them"): AC 2, 4 and 5 not met as written,
  AC 4's narrowed wording, and the six minor regressions listed in report.md's AC 5.
