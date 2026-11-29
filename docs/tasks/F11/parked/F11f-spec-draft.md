---
id: F11f
title: "Support cases, user search, test credit, revoking a user's sessions"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F11a]
lane: B
owns:
  - apps/admin/**
  - packages/api/src/{queries,mocks}/** # the users and support admin mocks
  - packages/i18n/src/messages/admin/*
frames: []
touches_money: true # test credit (ETB 1–1,000; BALANCE_CAP, FLAG_OFF)
touches_live: false
touches_ui: true
touches_api: true
touches_security: true # a typed phone number, revoking sessions
---
# F11f — Support cases, users and test credit

**Design frames:** —  
**Depends on:** F11a  
**Read first:** CLAUDE.md (rules 3, 9); docs/tasks/F11/spec.md; contracts `GET /admin/support/cases` (cursor pages),
`POST /admin/users/search` (no Idempotency-Key; 429 per admin; the phone in the body), `POST
/admin/users/{userId}/test-credit` (ETB 1–1,000; 409 BALANCE_CAP or FLAG_OFF; 503), `POST
/admin/users/{userId}/sessions/revoke` (204; 503).

## Goal
SUPPORT and OPS read the players' problem reports; OPS and FINANCE find a user by phone, give demo money (test
credit) and revoke a user's sessions when support asks.

## Scope
- Support cases (SUPPORT, OPS), paged by the server's cursor.
- User search by phone (OPS, FINANCE): the number typed stays out of URLs, query keys, history and logs; a 429 shown
  with its wait.
- Test credit (OPS, FINANCE): an amount in whole ETB sent as santim, one key per credit kept through 503; the wording
  the PM brings ("Demo money"); BALANCE_CAP and FLAG_OFF shown with the server's `detail`.
- Revoke sessions (SUPPORT, OPS): one key per revoke, 204 shown only after the server's answer.

Out (do not build here):
- Suspending a user or ledger adjustments (no route).

## Acceptance criteria
1. A phone search sends the number only in the POST body (an MSW test asserts no URL or query key holds it).
2. A test credit sends whole santim with one key, reused after 503; the balance shown is the server's.
3. Each role sees only what the contract's roles allow (nav and 403 page).

## Notes
- Split from F11 (the PM, 29 Nov 2026). F11f is in (the owner, 29 Nov). The PM asks about the wording before the plan.
