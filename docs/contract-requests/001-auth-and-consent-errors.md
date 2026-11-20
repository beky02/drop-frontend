---
status: proposed # proposed → accepted → in-contract → synced
requested_by: F01b
contract_version: 0.1.0
---

# Declare 401 UNAUTHENTICATED and 403 CONSENT_REQUIRED on user operations

## Why the frontend needs it
`ErrorCode` has `UNAUTHENTICATED` and `CONSENT_REQUIRED`, but only `POST /auth/telebirr` and `POST /auth/refresh`
declare a 401, and no operation declares `CONSENT_REQUIRED`. design-spec §6 maps `CONSENT_REQUIRED` → A1
(Welcome); F02's session refreshes on 401. Today the frontend can't know which status carries these codes, and
F01c's MSW mocks can't return them without inventing a response the operation doesn't declare. Without it: an
expired session or a missing consent shows the generic error instead of a silent refresh or A1.

## Proposed change
`openapi.yaml`: add a shared response and reference it on every operation whose `security` includes `bearer`
(`/me*`, `/drops/{dropId}/registrations`, `/drops/{dropId}/me`, `POST /drops/{dropId}/bids`, `/drops/{dropId}/share`,
`/wallet*`, `/awards/*`, `/support/cases`):

```yaml
components:
  responses:
    Unauthenticated:
      description: Missing, invalid or expired access token (code UNAUTHENTICATED). Refresh, then retry once.
      content:
        application/problem+json:
          schema: { $ref: "#/components/schemas/Problem" }
          example: { type: "https://drop.et/problems/unauthenticated", title: "Session expired", status: 401, code: UNAUTHENTICATED }
    ConsentRequired:
      description: The user hasn't accepted the current rules (code CONSENT_REQUIRED). Show A1, POST /me/consent.
      content:
        application/problem+json:
          schema: { $ref: "#/components/schemas/Problem" }
          example: { type: "https://drop.et/problems/consent-required", title: "Accept the rules first", status: 403, code: CONSENT_REQUIRED }

# on each bearer-secured operation, e.g. /drops/{dropId}/registrations post:
      responses:
        "401": { $ref: "#/components/responses/Unauthenticated" }
        "403": { $ref: "#/components/responses/ConsentRequired" }   # on every operation that consent gates
```

Please also say which operations consent gates (we assume all chargeable ones and `/me/preferences`, not
`GET /me` or `/me/consent`).

## Golden cases
None.

## Clients affected
Mini-app (session/refresh F02, A1 F02, every screen's error mapping); admin unaffected (`adminBearer`).

## Until it lands
F02 refreshes on any HTTP 401 by status (not code) and routes to A1 from `Session.consentRequired`; F01c mocks
no 401/403 on these operations. Unrecognised answers show the generic error with a retry.
