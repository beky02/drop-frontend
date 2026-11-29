---
id: F11d
title: "The claims call desk"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F11a]
lane: B
owns:
  - apps/admin/**
  - packages/api/src/{queries,mocks}/** # the claims operations' admin mocks
  - packages/i18n/src/messages/admin/*
frames: []
touches_money: false
touches_live: false
touches_ui: true
touches_api: true
touches_security: true # winners' contact phones, call notes, the proof photo URL
---
# F11d — The claims call desk

**Design frames:** —  
**Depends on:** F11a  
**Read first:** CLAUDE.md (rule 9); docs/tasks/F11/spec.md ("Contract 0.11.0: the call desk"); docs/tdd.md §8.2;
contracts `GET /admin/claims` (`AdminClaimRow`, `overdue`, at most 500 rows), `POST /admin/claims/{dropId}/attempts`,
`PATCH /admin/claims/{dropId}` (DELIVERY_AGREED, FORFEITED; OUT_FOR_DELIVERY and DELIVERED answer 409 FLAG_OFF while
`PRIZE_FULFILLMENT_ENABLED` is off; `publicPhotoUrl` is B23c: never sent).

## Goal
OPS and SUPPORT work the winners' call queue: who to call first, log each attempt, record the agreed delivery slot
or a forfeit, as the claim moves through E3's timeline.

## Scope
- The queue in the contract's order, with `overdue`, the open status and the contact phone (as the owner decides for
  rule 9 at this part's plan; the PM asks); a null `contactPhone` shown as such.
- Log an attempt (`REACHED`, `NO_ANSWER`, `BUSY`, `WRONG_NUMBER`; a 1–500 character note without phone numbers,
  emails or links: the server's 422 shown).
- PATCH: DELIVERY_AGREED with `agreedSlot {at, place}`, FORFEITED with a 5–500 reason (OPS only); OUT_FOR_DELIVERY and
  DELIVERED shown with the server's 409 FLAG_OFF while the flag is off.
- One key per action through 503 and re-sign-in.
- ADMIN, FINANCE and COMPLIANCE: no call desk in the nav; a 403 shows the role page.

Out (do not build here):
- A photo upload (no route); `publicPhotoUrl` (B23c).

## Acceptance criteria
1. The queue reads `GET /admin/claims` and shows each row's status, `overdue` and contact as the owner decides.
2. Logging an attempt sends one POST with its key, reused on 503; the row updates only from the server's answer.
3. SUPPORT can log attempts but not PATCH (the button isn't offered; a 403 shows the role page).

## Notes
- Split from F11 (the PM, 29 Nov 2026). The PM asks the owner about `contactPhone` (rule 9) before the plan.
