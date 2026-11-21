---
status: proposed # proposed → accepted → in-contract → synced
requested_by: F02c
contract_version: 0.1.1
---

# The current consent version, how `consentRequired` follows from it, and `/me/consent`'s errors

## Why the frontend needs it
A1 (Welcome, `/welcome`) records consent with `POST /me/consent { version, isAdult: true }`. The contract gives
`version` only an example (`"2026-11-19"`) and no way to learn the version the server expects; `Session` says
`consentRequired` without saying what it is compared with. F02c sends a build constant, `CONSENT_VERSION =
"2026-11-21"` — the date the A1 text was approved, our own name for it. If the backend compares the accepted version
with a current one of its own, every user who consented with our constant would be sent back to A1 at the next
sign-in, forever, and nothing on screen would say why. `/me/consent` also declares only `204`, so a refused
acceptance (a bad body, an under-18 KYC date of birth, PRD §7.2) can only show A1's generic "We couldn't save that".

## Proposed change
`openapi.yaml`, additive:

```yaml
components:
  schemas:
    Session:
      properties:
        consentRequired:
          type: boolean
          description: >-
            True when the user hasn't accepted `consentVersion` (never consented, or consented to an older one).
            Writes answer 403 CONSENT_REQUIRED until they do (contract request 001).
        consentVersion:
          type: string
          example: "2026-11-21"
          description: The rules version the user must accept now; send it as `version` to POST /me/consent.

paths:
  /me/consent:
    post:
      requestBody:
        content:
          application/json:
            schema:
              properties:
                version:
                  type: string
                  example: "2026-11-21"
                  description: Session.consentVersion. Any other value answers 422 VALIDATION (loc ["body", "version"]).
      responses:
        "204": { description: Recorded (a repeated Idempotency-Key replays the 204) }
        "403":
          description: Can't consent (code FORBIDDEN), e.g. telebirr KYC says the user is under 18 (PRD §7.2).
          content:
            application/problem+json:
              schema: { $ref: "#/components/schemas/Problem" }
        "422": { $ref: "#/components/responses/Problem" } # VALIDATION: a wrong version, isAdult not true
```

Please also say:
- whether the backend has a current version today, or stores any non-null `version` as consent (the mock does the
  latter: `consentRequired = consentVersion === null`);
- what an under-18 user sees from the backend (the 403 above, or a session that never signs in), so A1 can say so
  instead of the generic error;
- whether the Terms and Privacy texts will get URLs (a public field, or fixed paths) for A1 and F2 to link to.

## Golden cases
None.

## Clients affected
Mini-app (A1, the session). Admin unaffected.

## Until it lands
A1 sends `CONSENT_VERSION = "2026-11-21"` (`apps/miniapp/src/features/welcome/use-accept-consent.ts`), changed
together with the A1 text (`welcome.*`). Any refusal of `/me/consent` shows the generic "We couldn't save that"
and the next tap is a new attempt; `NETWORK` shows the offline line and the retry re-sends the same key. A1 links no
Terms or Privacy page. Once `Session.consentVersion` is synced, A1 sends it instead of the constant.
