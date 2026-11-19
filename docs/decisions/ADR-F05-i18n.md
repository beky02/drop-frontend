# use-intl without locale routing

**Status:** accepted · 19 Nov 2026

## Decision
Messages in `packages/i18n`; locale from `/me` preferences, cached locally; `am` default.

## Why
Static export + one URL per screen; telebirr users switch language in Settings.

## Consequences
No locale in URLs (fine for a mini-app).
