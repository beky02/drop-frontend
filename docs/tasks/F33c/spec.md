---
id: F33c
title: "Login part 3: A4 sign-up"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F33b]
lane: A # split from F33 at its plan gate (29 Nov 2026)
owns:
  - apps/miniapp/app/signup/page.tsx
  - apps/miniapp/src/features/auth/** # the sign-up screen
  - apps/miniapp/src/features/handle/** # a Signup-Token mode for the check, Suggest
  - packages/api/src/queries/auth.ts # the Signup-Token check's own key
  - packages/i18n/src/messages/auth/*
  - packages/api/src/mocks/areas/auth/** # signup with SIGNUP_TOKEN_INVALID and a stale consent version
  - apps/miniapp/src/routes.ts # the /signup row only
  - e2e/{auth.spec.ts,auth.ts,live-backend.smoke.ts}
  - docs/tasks/F33c/**
frames: ["V2AuthProfile"]
touches_money: false
touches_live: false
touches_ui: true
touches_api: true
touches_security: true # the sign-up token in memory only
---
# F33c — A4 sign-up

**Split from F33**; F33's spec is the source: its **A4** bullet and AC 5. Owner copy asks (the lead's scope): the SMS
switch's label (not "Drop alerts by SMS", which is Me's `newDropAlerts` row) and its sub-line (O14: drop starts only);
the help line without a built mask (rule 9: no mask before the API gives one).

## Acceptance criteria
F33's 5 and 10, plus F33's 9 for A4 (default, taken, invalid, ticked); the smoke signs up a fresh number.
