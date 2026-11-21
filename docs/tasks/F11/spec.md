---
id: F11
title: "Admin app"
status: todo # todo → in_progress → planned → verifying → done | blocked
depends_on: [F01, F03a]
frames: [] # no design yet; packages/ui + plain tables
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F11 — Admin app

**Design frames:** — (no design yet; use packages/ui + plain tables)  
**Depends on:** F01 F03a (narrowed from F03 at the F03 plan gate)  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- Auth with admin JWT from the backend; role-based nav (Admin, Ops, Finance, Support, Compliance).
- Products CRUD with reference-price evidence upload; Drop scheduler (ladder + entry + phases form with live `validateLadder` from `core-ts` and the same error codes; break-even estimate per PRD §9); publish.
- Live monitor (WS spectator + admin metrics), pause/resume/cancel with reason and second-approver flow.
- Claims call desk: queue, log attempt, agreed slot, delivered with photo.
- Reports (per drop, monthly compliance CSV), feature flags view (changes need two approvals + clearance ref).

## Acceptance criteria
1. Invalid ladders are blocked client-side with the same codes the backend returns.
2. Cancel requires a second approver (two different admin users in e2e).
