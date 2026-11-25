---
status: synced # proposed → accepted → in-contract → synced · done in 0.3.0–0.12.0 per drop-backend's audit, 25 Nov 2026; the shared responses tidy in B18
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

Added by F02b (20 Nov 2026): the session is built, and the mocks now answer outside the contract until this lands:

- A user operation called with an **expired** access token answers **401 `UNAUTHENTICATED`** (problem+json) before
  doing anything. The session refreshes once on any HTTP 401 from a non-`/auth` request and re-sends the request
  as it was (same Idempotency-Key and body). Please confirm a 401 there never means "acted, then refused".
- That 401 also comes from the **public** operations (`security: []`: `GET /drops`, `GET /drops/{dropId}`,
  `GET /drops/{dropId}/bids`, `GET /drops/{dropId}/result`, `/public/*`) and from `POST /live/ticket` (optional
  bearer) when an expired token is sent, because the client sends its token on every request. Please say what the
  backend does there: 401 (the client refreshes and re-sends) or an anonymous 200 (no personalised fields).
- `/auth/refresh` **rotates**: a refresh token works once; reusing one answers 401 and revokes the family (B04 AC 5).
  The client shares one refresh between parallel 401s, so it never reuses a token itself; a refresh lost on the
  network leaves the old token, whose reuse then signs the user in again through telebirr. Please confirm reuse
  answers 401 `UNAUTHENTICATED` (not 403).
  *Superseded (22 Nov 2026, F05d): contract 0.2.0 and 0.4.0 forbid that reuse. The client now spends a token when it
  sends it and signs in again when it may have been used.*
- `CONSENT_REQUIRED` is still not mocked on writes. The client routes to A1 from `Session.consentRequired`, and a
  locale chosen before consent is sent with `PATCH /me/preferences` right after `POST /me/consent` answers 204. The
  question above — which operations consent gates — decides whether that PATCH may go earlier.

## Contract 0.2.0 (synced 21 Nov 2026)
Partly answered: `info.description` now says any authenticated endpoint returns 401 `UNAUTHENTICATED`
(and 403 `FORBIDDEN` for a suspended or closed account), and documents the consent gate (403 `CONSENT_REQUIRED` on
every authenticated write except `POST /me/consent` and `POST /live/ticket`). Per operation, 401/403 are declared on
`/auth/*` and `/me*` only; drops, registrations, bids, wallet and awards still declare neither (drop-backend's
unmerged 0.3.0 adds them on the drop operations).

## Contract 0.3.0 / 0.4.0 (synced 21 Nov 2026)
Mostly answered: 401 is declared on every drop route (`GET /drops` and `/drops/{dropId}` with an optional bearer:
an invalid token there is 401, never "no drops"), and 403 `CONSENT_REQUIRED | FORBIDDEN` on join, leave and bids
(`GET /drops/{dropId}/me` and share declare `FORBIDDEN` only, so consent gates the writes). Still undeclared: 401/403
on `/wallet*`, `/awards/*` and `/support/cases`. The mocks now answer the declared ones as scenarios.
