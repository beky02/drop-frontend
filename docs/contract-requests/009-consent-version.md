---
status: accepted # proposed → accepted → in-contract → synced · 0.13.0 /config carries the consent version and links (B18)
requested_by: F02c
contract_version: 0.1.1 # our synced copy; drafted against drop-backend task/B04's 0.1.3, not on its main yet
---

# Let the client read the current consent version (and the Terms and Privacy links)

## Why the frontend needs it
A1 (Welcome, `/welcome`) records consent with `POST /me/consent { version, isAdult: true }`. drop-backend's B04
(contract 0.1.3 on `task/B04`) makes `version` "the server's current version": any other answers
`422 VALIDATION`, and the current one is a server setting (`CONSENT_VERSION`, default `"2026-11-19"`). The client has
no way to read it, so A1 sends a build constant matched by hand (`CONSENT_VERSION = "2026-11-19"`,
`apps/miniapp/src/features/welcome/consent-version.ts`, chosen at the F02c review). The day the server's setting and
the app's constant differ — a new rules text on either side, or a deploy order mistake — every first-time user gets
422 on "Get started", A1 shows "We couldn't save that", and nobody can get past it until both sides change. A1 also
says "By tapping Get started you accept these rules" with nothing to link for the Terms and Privacy texts.

What 0.1.3 already answers (from our questions, no longer asked here): a wrong version → 422 VALIDATION; a repeated
acceptance → 204; under-18 → `403 AGE_RESTRICTED` at `POST /auth/telebirr` (no account); only writes answer
`403 CONSENT_REQUIRED` (reads still work).

## Proposed change
`openapi.yaml`, additive. A new name for the required version — `Me.consentVersion` already means the version the
user **accepted**, so the same name must not mean the required one elsewhere:

```yaml
components:
  schemas:
    Me:
      properties:
        consentVersion:
          type: [string, "null"]
          description: The rules version the user accepted (null = never). Compare with Session.requiredConsentVersion.
    Session:
      properties:
        requiredConsentVersion:
          type: string
          example: "2026-11-19"
          description: >-
            The rules version the user must accept now (the server's current version). Send it as `version` to
            POST /me/consent. `consentRequired` is true until the user has accepted it.
        legal:
          type: object
          description: Where the texts the user accepts live, for A1 and Settings (F2) to link to.
          properties:
            termsUrl: { type: string, format: uri, example: "https://drop.et/legal/terms?v=2026-11-19" }
            privacyUrl: { type: string, format: uri, example: "https://drop.et/legal/privacy?v=2026-11-19" }
```

If the version is not per user, a public read works as well (`GET /public/consent` →
`{ version, termsUrl?, privacyUrl? }`, `security: []`); please pick one.

## Golden cases
None.

## Clients affected
Mini-app (A1, the session; Settings F2 for the links). Admin unaffected.

## Until it lands
A1 sends `CONSENT_VERSION = "2026-11-19"`, equal to B04's default, and `consent-version.test.ts` fails when A1's
consent text changes without a new version — change the copy, the constant and drop-backend's `CONSENT_VERSION`
together. Any refusal shows A1's generic error and the next tap is a new attempt; `NETWORK` shows the offline line and
the retry re-sends the same key. A1 links no Terms or Privacy page. Once `requiredConsentVersion` is synced, A1 sends
it instead of the constant (and keeps the constant only as the name of the text it shows).

## Contract 0.2.0 (synced 21 Nov 2026)
Partly answered: `Me.currentConsentVersion` is the version `POST /me/consent` expects, `Me.consentRequired` is true
while `consentVersion` ≠ `currentConsentVersion`, and `info.description` says the mini-app ships the rules for one
version and must reload when `currentConsentVersion` differs from it (the server bumps the version only after that
frontend is live). Not in the contract: the Terms and Privacy links. Frontend follow-up: compare
`Me.currentConsentVersion` with `CONSENT_VERSION` and reload on a difference — without a reload loop when a cached
old bundle is served (needs its own small task).
