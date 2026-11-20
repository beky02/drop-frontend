---
status: proposed # proposed → accepted → in-contract → synced
requested_by: F01c
contract_version: 0.1.0
---

# Declare 404 for unknown ids, and 403 on claim and callback

## Why the frontend needs it
Only `GET /drops/{dropId}` declares `404`, and only `GET /awards/{dropId}` declares `403`. Every other operation
on a drop or an order answers only its success status in the contract, so a mistyped or stale `?id=` (a shared
link to a drop that was removed, an old top-up order after a reinstall) has no documented answer. Screens: A3
detail, B1 waiting room, C-states (`GET /drops/{dropId}/me`, bids), D1–D4 result, share, B4/G4 top-up polling,
E1–E3 claim. Without it the UI can only show the generic error, and F01c's mocks can't answer an unknown id with
anything the contract declares.

## Proposed change
`openapi.yaml`, in the style of `GET /drops/{dropId}`:

```yaml
  /drops/{dropId}/registrations:   # post and delete
      responses:
        "404": { $ref: "#/components/responses/Problem" }   # NOT_FOUND
  /drops/{dropId}/me:              # get
  /drops/{dropId}/bids:            # post and get
  /drops/{dropId}/result:          # get
  /drops/{dropId}/share:           # get
  /wallet/topups/{orderId}:        # get
  /awards/{dropId}:                # get
  /public/drops/{dropId}/log.csv:  # get
        "404": { $ref: "#/components/responses/Problem" }   # NOT_FOUND
  /awards/{dropId}/claim:          # post
  /awards/{dropId}/callback:       # post
        "403": { $ref: "#/components/responses/Problem" }   # FORBIDDEN: not this drop's winner
        "404": { $ref: "#/components/responses/Problem" }   # NOT_FOUND
```

## Golden cases
None.

## Clients affected
Mini-app (F04, F06, F07, F08, F09, F10).

## Until it lands
F01c's mocks answer an unknown drop or order with `404 NOT_FOUND` and a claim or callback by someone other than
the winner with `403 FORBIDDEN` (problem+json); `contract.test.ts` lists these as the only answers outside the
contract. Screens treat any undeclared answer as the generic error with a retry.
