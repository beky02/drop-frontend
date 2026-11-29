---
id: F33b
title: "Login part 2: A2 phone and A3 code"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
depends_on: [F33a]
lane: A # split from F33 at its plan gate (29 Nov 2026)
owns:
  - apps/miniapp/app/login/{page.tsx,code/page.tsx}
  - apps/miniapp/src/features/auth/** # the phone field, OtpInput, the code screen
  - apps/miniapp/src/lib/tab-store.ts
  - packages/i18n/src/messages/auth/*
  - packages/api/src/mocks/areas/auth/** # otp request/verify, stateful (OTP_LOCKED, CODE_EXPIRED, replays)
  - apps/miniapp/src/routes.ts # the /login and /login/code rows only
  - e2e/{auth.spec.ts,auth.ts,live-backend.smoke.ts}
  - docs/tasks/F33b/**
frames: ["V2AuthPhone", "V2AuthPhoneError", "V2AuthCode", "V2AuthCodeError", "V2AuthCodeResend"]
touches_money: false
touches_live: true # A3's lock and resend countdowns on the server's time (the lead's fix 7)
touches_ui: true
touches_api: true
touches_security: true # the phone never in the URL or storage beyond the tab store; the code; resend
---
# F33b — A2 phone and A3 code

**Split from F33**; F33's spec is the source: its **A2** and **A3** bullets and ACs 1–4. The user's own full number on
A2/A3 is allowed (CLAUDE.md rule 9): `checkScreen()`'s `ownPhone` on `/login` and `/login/code` (the lead's fix 3).
`422 PHONE_INVALID` is 422 `VALIDATION` with `reason: PHONE_INVALID`. The countdowns turn each absolute time into a
duration at receipt (the answer's `X-Server-Time`, or `Retry-After`) held as an `answer-by` deadline (the lead's fix 7).

## Acceptance criteria
F33's 1, 2, 3, 4 and 10, plus F33's 9 for A2 (empty, valid, error, sending, rate-limited) and A3 (typing, filled, wrong
code, expired with resend, locked); the real-backend smoke signs in with a fresh number each run.
