---
id: F33
title: "Login: welcome, phone, code, new account, logout"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F30, F31]
lane: A # lane A takes it (the PM, 29 Nov 2026): lane B has F34b, then F34c
backend: [B16, B16a, B18]
owns:
  - apps/miniapp/app/welcome/page.tsx
  - apps/miniapp/app/login/{page.tsx,code/page.tsx}
  - apps/miniapp/app/signup/page.tsx
  - apps/miniapp/src/features/welcome/** # consent-version.ts and use-accept-consent.ts kept; the V1 screen restyled
  - apps/miniapp/src/features/auth/** # phone, code, signup; OtpInput in components/
  - apps/miniapp/src/lib/{session.ts,session.test.ts,session-gate.tsx,session-gate.test.tsx,query-client.ts}
  - packages/i18n/src/messages/auth/*
  - packages/api/src/queries/auth.ts
  - packages/api/src/mocks/areas/auth/**
  - e2e/auth.spec.ts
  - apps/miniapp/src/routes.ts # the /welcome, /login, /login/code and /signup rows only
frames: ["V2Auth", "V2AuthPhone", "V2AuthPhoneError", "V2AuthCode", "V2AuthCodeError", "V2AuthCodeResend", "V2AuthProfile"]
touches_money: false # true → money-reviewer (A1's "from ETB 10" fact is a money-copy line only)
touches_live: false # true → live-clock-reviewer
touches_ui: true # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (otp/request, otp/verify, signup, handles, logout, the 401 resend)
touches_security: true # true → security-reviewer (tokens, sign-up token, phone in storage, resend, logout)
---
# F33 — Login: welcome, phone, code, new account, logout

**Split at its plan gate (29 Nov 2026, the lead's scope):** F33a (the session, the gate, A1, the consent view, logout),
then F33b (A2, A3), then F33c (A4), all lane A. This spec stays the source for each part's bullets and ACs.

**Design frames:** V2Auth (A1); V2AuthPhone, V2AuthPhoneError (A2); V2AuthCode, V2AuthCodeError, V2AuthCodeResend
(A3); V2AuthProfile (A4)  
**Depends on:** F30 (Me's Log out row), F31 (lane order)  
**Read first:** CLAUDE.md rules 5, 8, 9; docs/v2/backend-discussion.md "Changes in 0.13.0" (`smsReminders` at
signup); docs/design/design-spec.md §2.4, §2.9; docs/v2/routes.md (A1–A4: the phone never goes in a URL);
docs/handoff/04-screens.md A1–A4; 03-flows.md §1 and §14; 02-rules.md §12; 06-acceptance.md
§1; joint plan Appendix A1 (`phone`, `otp`, `handle`, `consent`) and A2; `docs/tasks/BACKLOG.md` "F04f, F04g"
rows; `apps/miniapp/src/lib/session.ts`.

## Goal
In phase 1 a player signs in with their phone number and a 6-digit SMS code, a new number picks a nickname and
ticks 18+, and anyone can log out; the session's last F04f gaps at the 401 resend close here.

## Scope
- **Session** (`lib/session.ts`, hand-written, not zustand: ADR-F11), smallest change:
  - `start()` restores the stored session, else ends `anonymous`; the telebirr bridge sign-in runs only from A1's
    button while `flags.telebirrLogin` is on.
  - `signIn(session)` for verify's SIGNED_IN and signup's 201: stores it and starts a new identity (F02d).
  - `signOut()`: `POST /auth/logout {refreshToken}` (bounded; a failure or no answer still signs out here), clears
    the stored session and the previous user's cache, new identity, → `/welcome`. Me's Log out row (F30) calls it.
  - the sign-up token and its expiry live in memory only; a reload on `/signup` returns to `/login`.
  - **SEC1:** at the 401 resend, check the request's own deadline on the monotonic clock (F27's `answer-by.ts`), not
    only `signal.aborted`. **SEC2:** resend as `new Request(again, { signal: request.signal })`. `retry()` during a
    refresh joins it (F05e Q5). **SEC3:** `forgetPreviousUser` sets the identity after its reset batch.
- **SessionGate:** every route is public (the owner: screens before login) except a list kept in `session-gate.tsx`:
  `/me*`, `/claim*`, `/drop/wait`, `/drop/joining`, `/drop/joined`, `/drop/live`. An anonymous user there →
  `/welcome?next=<that path and query>`; `next` is honoured only when its path is a routes.ts path. A signed-in
  user on `/welcome`, `/login*` or `/signup` → `next` or `/`. Signed in with `consentRequired` → `/welcome`,
  which then shows the consent view (today's `features/welcome` logic on the kit) instead of A1.
- **A1 `/welcome`**, phase-1 variant: language toggle አማ | EN (saved locally); logo, hero, title; facts with
  "Join a drop from ETB 10" from money-copy.md (the entry-fee fact is dropped while it is pending); the phone button
  is the primary mint button (→ `/login`); the telebirr button and its note render only with `flags.telebirrLogin`
  (then its error banner too); the practice link shows only once the `/practice` row of `routes.ts` has its
  `headingKey` (F35); legal line with `config.consent`'s Terms and
  Privacy urls for the locale (`https:` only).
- **A2 `/login`:** BackBar (→ `/welcome`); PhoneField `+251` + 9 digits starting with `config.phone.leadingDigits`,
  shown `### ### ###`, `inputmode="tel"`, `autocomplete="tel-national"`; pasted or typed `0911…`, `+251911…`,
  `251911…` and spaces normalise; Send code disabled until valid. `POST /auth/otp/request {phone, channel: "sms",
  locale}` → 202: the phone, `expiresAt`, `resendAvailableAt` go to the tab store (`lib/tab-store.ts`, never the URL)
  → `/login/code`. 422 PHONE_INVALID → the red help line; 429 RATE_LIMITED → "Try again in …" from `Retry-After`;
  429 OTP_LOCKED → the time left from `lockedUntil`. Sending: spinner, field locked. Same screens whether or not the
  number has an account.
- **A3 `/login/code`** (no phone in the tab store → `/login`):
  - OtpInput (`features/auth/components/`): `config.otp.codeLength` boxes 56 px tall over one hidden
    `<input autocomplete="one-time-code" inputmode="numeric">`; paste fills every box; WebOTP
    (`navigator.credentials.get({ otp })`) where supported, aborted on leave; auto-submit on the last digit; Verify.
  - `POST /auth/otp/verify {phone, code}` with one Idempotency-Key per code; a lost answer (network, 5xx, 503 after
    `Retry-After`) is retried with the same key (a replay mints a fresh session). SIGNED_IN → `signIn` → `next` or
    `/`; PROFILE_REQUIRED → `/signup`.
  - 400 INVALID_CODE → red boxes, "… You have {triesLeft} tries left." (ICU plural), boxes cleared, focus kept;
    400 CODE_EXPIRED and `expiresAt` passed → the expired state; 429 OTP_LOCKED → "Try again in m:ss" counting to
    `lockedUntil` on the `X-Server-Time` offset, then back to `/login`.
  - resend: "You can ask for a new code in m:ss" until `resendAvailableAt`, then "Send SMS again" (otp/request);
    "Call me with the code" only with `config.otp.voice`. The lifetime and tries line uses `config.otp`'s numbers.
  - "Change" → `/login` with the phone kept; the PIN safety line.
- **A4 `/signup`:** no back; nickname TextField with a 400 ms debounced `GET /handles/check` and **Suggest**
  (`GET /handles/suggest`), both with the `Signup-Token` header; reasons TAKEN, TOO_SHORT, TOO_LONG, BAD_CHARACTERS,
  MIXED_SCRIPTS, NOT_ALLOWED each with a line; one script per name, length and pattern from `config.handle`; Language
  segmented; the SMS switch (the board's "Drop alerts by SMS") = `smsReminders`, the drop-start SMS reminders (O14),
  on by default; `newDropAlerts` isn't sent and takes the server default (false; Me's "Drop alerts" row, F30, changes
  it); the 18+ and Terms tick; **Create account** disabled until the tick and a valid name. `POST /auth/signup
  {signupToken, handle, locale, smsReminders, isAdult: true, consentVersion: config.consent.currentVersion}` (the body
  drop-backend confirmed for 0.13.0) with one key, the same key on a retry after no answer. 409
  HANDLE_TAKEN and 422 HANDLE_INVALID → under the field; 400 SIGNUP_TOKEN_INVALID → `/login` with a line; 422
  VALIDATION for an old consent version → refetch `/config`, untick; 429 → `Retry-After`. 201 → `signIn` → `/`.
- Mocks: every answer above, including OTP_LOCKED, CODE_EXPIRED, replays and SIGNUP_TOKEN_INVALID.
- Delete the V1 welcome screen and its tests once A1 and the consent view replace them.
- **Fake timers** (F04f's BACKLOG row, `F02c Q2`): `welcome.test.tsx`'s tap-latch waits (`TAP_LATCH_MS + 50`, about
  2 s of real time) move to fake timers with MSW, every case kept; where the consent view's tests replace
  `welcome.test.tsx`, they start on fake timers.

Out (do not build here):
- telebirr login and account linking (phase 2, O11); voice codes (off in phase 1); "log out of every device" (Help
  copy, F34; the revoke is an admin action).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. `phone-field.test.tsx`: `911234142`, `0911234142`, `+251911234142`, `251911234142` and `911 234 142` all show
   `911 234 142` and send `+251911234142`; `812345678` and `91234` show the error with Send code disabled.
2. `login.test.tsx`: the phone never appears in `location.href`; 429 RATE_LIMITED and OTP_LOCKED show their times.
3. `otp-input.test.tsx`: paste fills all boxes; the last digit submits once; a wrong code clears and keeps focus;
   WebOTP's answer fills and submits; leaving aborts it.
4. `code.test.tsx`: one key per code, the same key after a lost answer; triesLeft 2 and 1 read right in en and am;
   the lock counts down from `lockedUntil` with a skewed device clock; resend only after `resendAvailableAt`; voice
   hidden while `config.otp.voice` is false.
5. `signup.test.tsx`: check and suggest send `Signup-Token`; each reason shows its line; Create account waits for the
   tick; the body carries `smsReminders` (true unless switched off) and `config.consent.currentVersion`, and never
   `newDropAlerts`; SIGNUP_TOKEN_INVALID returns to `/login`.
6. `session.test.ts`: `signIn` and `signOut` change the identity and clear the previous user's cache; logout signs
   out after a failed or lost `/auth/logout`; SEC1 (a throttled deadline that passed during the refresh: no resend),
   SEC2 (an abort during the resend cancels it), `retry()` during a refresh, SEC3's order — each shown red, then green.
7. `session-gate.test.tsx`: `next` outside routes.ts is ignored; consentRequired shows the consent view.
8. The welcome and consent-view tests wait on no real time (no `setTimeout` wait left in them), every case kept, run
   time before and after in report.md.
9. `auth.spec.ts` `checkScreen()` en + am at 360×800: A1 (flag off, flag on, telebirr error), A2 empty, valid, error,
   sending, rate-limited; A3 typing, filled, wrong code, expired with resend, locked; A4 default, taken, invalid,
   ticked; consent view; offline.
10. Gate output (plan §4). This closes F04f.

## Notes
- A2's field and A3's "We sent it to +251 911 234 142" show the user's own full number, which `checkScreen()`'s
  "no full number outside E1/E2" check refuses: the plan asks the owner; the default is to show it (the user typed it)
  and exempt `/login` and `/login/code` in this spec's `checkScreen()` calls.
- A4's switch sub-line "and when you are outbid" breaks O14: draft one about drop starts only. Its label too: the
  board's "Drop alerts by SMS" would share a name with Me's "Drop alerts" row, which is `newDropAlerts` (draft en +
  am, listed for the owner's copy review). A1's phone button needs a phase-1 label (draft); "Use a different number"
  assumes telebirr.
- Gate: docs/v2/plan.md §4. Copy: English and Amharic in the task's own namespace; money lines only from
  docs/v2/money-copy.md (pending lines don't ship).
