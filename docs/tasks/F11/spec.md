---
id: F11
title: "Admin app"
status: blocked # on hold until the owner's UI design (3 Dec 2026; before: until the mini-app is finished, 29 Nov). The contract mapping is drafted in docs/admin/screens.md · todo → in_progress → planned → verifying → done | blocked
depends_on: [F01, F03a]
frames: [] # no design yet; packages/ui + plain tables
touches_money: true # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
> **25 Nov 2026 (V2 plan):** deferred by the owner until after the V2 mini-app (F36); docs/v2/plan.md §1.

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
- **24 Nov 2026:** paid bids only (ADR-F09): no free-token rows or `FREE_TOKENS_ENABLED` in reports or the flags
  view (request 018 deprecates `tokenBids` / `tokenFaceValueSantim`). Join while live (ADR-F10, request 019): the live
  monitor's registered count grows during a drop; the funding gate is still checked at the start.

## Acceptance criteria
1. Invalid ladders are blocked client-side with the same codes the backend returns.
2. Cancel requires a second approver (two different admin users in e2e).

## Contract 0.11.0 (synced 24 Nov 2026): the call desk
The changelog's **Frontend (admin)** items (contracts/openapi.yaml `/admin/claims…` and `AdminClaimRow` are the detail):
- **Roles:** the queue and attempts are OPS and SUPPORT; `PATCH` is OPS only. ADMIN, FINANCE and COMPLIANCE get 403
  (the rows carry contact phones): hide the call desk for them.
- **`GET /admin/claims`:** at most 500 rows, in the order the contract describes; `overdue` (new, required); `status`
  is one of the six open statuses; `contactPhone` may be null.
- **`POST …/attempts`:** the body is exact; `note` 1–500 characters with no phone numbers (also in Ethiopic numerals or
  letters for digits), emails or links (→ 422). 404 without an award, 409 when UNCLAIMED or ended.
- **`PATCH`:** the body is exact and `status` is required: DELIVERY_AGREED with `agreedSlot {at, place}`, DELIVERED
  with `proof {photoUrl (https), idChecked: true}`, FORFEITED with `reason` (5–500), each refused with another status.
  OUT_FOR_DELIVERY answers 409 `FLAG_OFF` while `PRIZE_FULFILLMENT_ENABLED` is off (the default).
