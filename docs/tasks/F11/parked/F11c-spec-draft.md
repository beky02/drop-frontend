---
id: F11c
title: "The live monitor: pause, resume and cancel by two admins"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F11b]
lane: B
owns:
  - apps/admin/**
  - packages/api/src/{queries,mocks}/** # the lifecycle commands' admin mocks
  - packages/i18n/src/messages/admin/*
frames: []
touches_money: true # cancel refunds every fee; BALANCE_CAP
touches_live: true # a running drop's state and deadline on screen (clock maths only via core-ts)
touches_ui: true
touches_api: true
touches_security: true # two-admin approvals, reasons in the audit log
---
# F11c — The live monitor and the lifecycle commands

**Design frames:** —  
**Depends on:** F11b (and F11a's list, client and KeyBusy helper)  
**Read first:** CLAUDE.md; docs/tasks/F11/spec.md; docs/tdd.md §6 (pause and resume), §7.3; docs/prd.md §8;
contracts `POST /admin/drops/{dropId}/{action}` (pause, resume, cancel: 202 `AdminApproval`, 200 `AdminDropRow`, 409
INVALID_STATE / NEEDS_APPROVAL / BALANCE_CAP, 422 reason rules, 503), `GET /admin/drops` (`pendingApprovals`).

## Goal
An ADMIN or OPS admin watches running drops (polling `GET /admin/drops`), requests a pause, resume or cancel with a
reason, and a second admin approves it; nothing changes until the server applies it.

## Scope
- The monitor: running and scheduled drops from `GET /admin/drops`, polled (no admin socket, no metrics route);
  any time left computed only through `packages/core-ts`.
- Request (no `approvalId` → 202 PENDING, shown with its `expiresAt`) and approve (another admin, with the
  `approvalId` → 200). Own request or own drop's cancel → NEEDS_APPROVAL; expired, used or superseded →
  INVALID_STATE with the server's `detail`.
- The reason field (5–500, no personal data: the server's 422 shown); the requester's pause or cancel reason is
  shown to players (the copy the PM brings).
- Cancel's BALANCE_CAP: the request stays pending; the "escalate to finance" line the PM brings.
- One key per command and admin; reused through 503 and re-sign-in; an approval is the approver's own action (its
  own key).
- Postpone hidden until B25 unmarks `POST /admin/drops/{dropId}/postpone`.

Out (do not build here):
- Live metrics (bids/sec, connections: no route), a spectator socket (no admin channel; rule 11).

## Acceptance criteria
1. Cancel requires a second approver (F11's AC 2): in e2e or an integration test, admin A's request is PENDING and
   admin B's approval applies it; A approving their own answers NEEDS_APPROVAL on screen.
2. Nothing on screen says paused, resumed or cancelled before the server's 200.
3. BALANCE_CAP leaves the request pending with the finance line; a retry after 503 reuses the key.

## Notes
- Split from F11 (the PM, 29 Nov 2026). The PM brings the BALANCE_CAP copy and the reason hint before the plan.
