/**
 * The version of the rules text A1 shows — `welcome.*` in @drop/i18n — sent as `version` with `POST /me/consent`.
 * drop-backend decides the current version (B04: `CONSENT_VERSION`, default "2026-11-19") and refuses any other with
 * 422 VALIDATION, so this must equal the server's — and A1's text must be the text that version names: change the copy,
 * the version and the backend's setting together (consent-version.test.ts fails when the copy changes alone). Since
 * contract 0.2.0 the server names its version in `Me.currentConsentVersion`; reloading when it differs from this one
 * is still to do (contract request 009, follow-up). No imports: e2e reads it too.
 */
export const CONSENT_VERSION = "2026-11-19";

/** The messages a user consents to on A1 (`welcome.<key>`), in both languages. */
export const CONSENT_TEXT_KEYS = [
  "rules.0",
  "rules.1",
  "rules.2",
  "rules.3",
  "rules.4",
  "rules.5",
  "privacy",
  "adult",
  "accept",
] as const;
