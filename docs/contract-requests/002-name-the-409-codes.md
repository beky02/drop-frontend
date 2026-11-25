---
status: synced # proposed → accepted → in-contract → synced · done in 0.3.0, 0.7.0 and 0.9.1 per drop-backend's audit, 25 Nov 2026
requested_by: F01b
contract_version: 0.1.0
---

# Name the error codes on leave, top-up and return 409s

## Why the frontend needs it
`DELETE /drops/{dropId}/registrations`, `POST /wallet/topups` and `POST /wallet/returns` answer
`"409": { $ref: "#/components/responses/Problem" }` with no codes listed, unlike join and bid. `ErrorCode` has
`CANNOT_LEAVE_PAID`, `BALANCE_CAP` and `INSUFFICIENT_REFUNDABLE`, which look meant for them, but nothing says so
(nor whether `LIMIT_REACHED_DAILY`/`_MONTHLY`, `ON_BREAK`, `EXCLUDED` or `FLAG_OFF` can come back from a top-up).
Screens: leave sheet (A3), B2/B3 top-up "balance cap" message (F07), wallet return confirm sheet (F10). Without
it the UI guesses from the code names and F01c's scenarios can't be derived from the contract.

## Proposed change
`openapi.yaml`, in the style of join and bid:

```yaml
  /drops/{dropId}/registrations:
    delete:
      responses:
        "409":
          description: CANNOT_LEAVE_PAID | JOIN_CLOSED (already started)
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
  /wallet/topups:
    post:
      responses:
        "409":
          description: BALANCE_CAP (balance + amount > balanceCapSantim) | ON_BREAK | EXCLUDED | FLAG_OFF
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
              example: { type: "https://drop.et/problems/balance-cap", title: "Balance limit reached", status: 409, code: BALANCE_CAP }
  /wallet/returns:
    post:
      responses:
        "409":
          description: INSUFFICIENT_REFUNDABLE (amount > refundableSantim) | FLAG_OFF
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
```

The code lists above are our reading; please correct them to what the backend returns.

## Golden cases
None.

## Clients affected
Mini-app (F04 leave, F07 top-up, F10 return).

## Until it lands
F01c mocks only the code each name implies (`CANNOT_LEAVE_PAID`, `BALANCE_CAP`, `INSUFFICIENT_REFUNDABLE`); any
other 409 shows the generic error.

## Contract 0.3.0 (synced 21 Nov 2026)
Partly answered: leave's 409 is `JOIN_CLOSED | CANNOT_LEAVE_PAID`, and drop-backend checks closed first (a live
drop answers `JOIN_CLOSED` even after a paid entry; the mock follows). Top-up and return 409s still name no codes.
