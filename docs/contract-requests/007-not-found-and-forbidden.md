---
status: synced # proposed → accepted → in-contract → synced
requested_by: F01c
contract_version: 0.1.0
---

# Declare 404 for unknown ids, 403 on claim and callback, and 400 for a malformed request

## Why the frontend needs it
Only `GET /drops/{dropId}` declares `404`, and only `GET /awards/{dropId}` declares `403`. Every other operation
on a drop or an order answers only its success status in the contract, so a mistyped or stale `?id=` (a shared
link to a drop that was removed, an old top-up order after a reinstall) has no documented answer. Screens: A3
detail, B1 waiting room, C-states (`GET /drops/{dropId}/me`, bids), D1–D4 result, share, B4/G4 top-up polling,
E1–E3 claim. Without it the UI can only show the generic error, and F01c's mocks can't answer an unknown id with
anything the contract declares.

## Proposed change
`openapi.yaml`, in the style of `GET /drops/{dropId}`, with the codes in each response's `description` (the style
contract request 002 asks for):

```yaml
        "404":
          description: NOT_FOUND
          content: { application/problem+json: { schema: { $ref: "#/components/schemas/Problem" } } }
```

on `POST`/`DELETE /drops/{dropId}/registrations`, `GET /drops/{dropId}/me`, `POST`/`GET /drops/{dropId}/bids`,
`GET /drops/{dropId}/result`, `GET /drops/{dropId}/share`, `GET /wallet/topups/{orderId}`, `GET /awards/{dropId}`,
`POST /awards/{dropId}/claim`, `POST /awards/{dropId}/callback` and `GET /public/drops/{dropId}/log.csv`; and

```yaml
        "403":
          description: FORBIDDEN (not this drop's winner, or no session) | CONSENT_REQUIRED
          content: { application/problem+json: { schema: { $ref: "#/components/schemas/Problem" } } }
```

on `POST /awards/{dropId}/claim` and `POST /awards/{dropId}/callback`, and the same description on the existing
`403` of `GET /awards/{dropId}`. This must agree with contract request 001, which proposes `403 CONSENT_REQUIRED` on
every operation consent gates: one `403` per operation carrying both codes, not two definitions.

A malformed request has no declared answer either: `GET /drops` without its required `status` (or an unknown tab),
a body that isn't JSON, and an amount that isn't integer santim at the contract's `minimum` (`amountSantim ≥ 100`
on top-ups and returns, limits ≥ 0). Please declare the status the backend uses (400 or FastAPI's 422) with
`description: VALIDATION` on those operations.

## Golden cases
None.

## Clients affected
Mini-app (F04, F06, F07, F08, F09, F10).

## Until it lands
F01c's mocks answer an unknown drop or order with `404 NOT_FOUND`, a claim or callback by someone other than the
winner (or without a session) with `403 FORBIDDEN`, and a malformed request with `400 VALIDATION` (problem+json);
`contract.test.ts` checks every one of them on every operation they apply to. Screens treat any undeclared answer as the generic error with a retry.

## Contract 0.2.0 (synced 21 Nov 2026)
Partly answered: malformed bodies on `/auth/*` and `/me*` answer 422 `VALIDATION` (not 400), and those operations
declare 403 `FORBIDDEN`. The 404s, the claim/callback 403 and the other operations' 4xx are still undeclared.

## Contract 0.3.0 / 0.4.0 (synced 21 Nov 2026)
Partly answered: 404 `NOT_FOUND` is declared on join, leave, `GET /drops/{dropId}/me`, `POST …/bids` and share, and
422 `VALIDATION` for a non-UUID `dropId`, an unknown `GET /drops` status or cursor, and a missing or malformed
Idempotency-Key (join, leave, bids). The mocks now answer **422** (not 400) for every malformed request, as the
backend's validation does. Still undeclared: 404 on `GET …/bids`, result, top-up status, awards and the public log;
403 on claim and callback.

## F04d (22 Nov 2026): the top-up status 404 now decides money
On `GET /wallet/topups/{orderId}` please declare the 404 as "no such order of this user" (0.7.0 words it so). Until
it is synced A4b reads a 404 on the order owner's own "Check again" that way: the kept order is released and the
priced button shows, with nothing ordered by that tap. A poll's 404 releases nothing.

## Contract 0.12.0 (synced 24 Nov 2026)
Answered for the rest: 404 `NOT_FOUND` and 422 `VALIDATION` are declared on `GET …/bids`, the result and
`log.csv` (with 503 on the two logs). 0.11.0 had already answered awards, claim and callback with 403. Nothing in
this request is left open.
