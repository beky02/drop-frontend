---
id: F10d
title: "Split from F10b: Help and Report a problem"
status: superseded # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F10b]
frames: ["F6"]
touches_money: false # true → money-reviewer
touches_live: false # true → live-clock-reviewer (true if receipts are kept from the bid's 201: F10b plan D2)
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (POST /support/cases)
touches_security: true # true → security-reviewer (the support message, links built from data)
---
> **25 Nov 2026 (V2 plan):** superseded by F34 (V2 help); docs/v2/plan.md §1.

# F10d — Help and Report a problem

**Design frames:** F6 (not exported: design-spec §4 F6 and PRD §5.3 S9 are the reference)  
**Depends on:** F10b (shares the Settings sub-page header and the fairness link)  
**Read first:** CLAUDE.md, docs/design/design-spec.md §4/§7, PRD §5.3 S9, contracts/ operation `POST /support/cases`
(0.12.0 changelog), `docs/tasks/F10b/plan.md` D1–D2

## Goal
A user can read answers to common questions and report a problem to DROP's support team: from a drop, the report
carries the drop (and the user's bid receipts once the API can list them), is sent once with one idempotency key, and
the user sees the server's answer.

## Scope
- `/settings/help` (F6): FAQ (copy drafted at the plan gate), "Report a problem" with a category
  (BID, PAYMENT, PRIZE, ACCOUNT, OTHER) and a message (1–2000 characters, the contract's rules), and `?id=<dropId>`
  prefilling the drop.
- `POST /support/cases` with one key per send (made at the tap; the same on Try again after no answer; a new send
  gets a new key), 201 → "Sent" with the server's `caseId`/`createdAt`; 403 consent / suspended, 422, 429 with
  `Retry-After`, 503 → their own copy.
- A "Report a problem" link from the result screen (D1–D4) and from the drop's fairness page.

Out (do not build here):
- Chat and call rows: the contract has no support channel or number outside a winner's claim (`supportNumber`).
  Ask at the plan gate (a contract request, or app config).

## Acceptance criteria
1. "Report a problem" from a drop prefills the drop and the user's bid receipts, sends one idempotency key per send
   (the same on Try again), and shows the server's answer. (F10b's spec AC 1; the receipts as F10b's gate decides, D2.)
2. Frame F6 matches (am/en).

## Notes
- Split from F10b on 24 Nov 2026 (F10b plan D1).
- Receipts: no read returns the caller's `bidId`s (F10b plan D2; contract request 017 if F10b's gate agrees).
