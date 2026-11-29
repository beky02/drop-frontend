# F33 — plan (one task again: the owner, 29 Nov 2026)

**Auto-approved** (chain mode, lane A). F33 was split at its plan gate into F33a/F33b/F33c; the owner folded it back
into one task on one branch (`task/F33-login`), one review panel, one final verify, one real-backend smoke. F33b and
F33c are `superseded`. Lean: the smallest safe diff, the kit and the existing mocks reused, no further splits.

## Part 1 — the session, the gate, A1, the consent view, logout (built)
`docs/tasks/F33a/plan.md` is part 1, as written there (D1–D6; D1 approved by the owner, D2 by the PM). Its proofs are
in `docs/tasks/F33a/report.md`.

## Part 2 — A2 phone (`/login`) and A3 code (`/login/code`)
- **The login state** (`features/auth/login-state.ts`): the phone (`+2519…`), the code's `expiresAt` and
  `resendAvailableAt`, and the server-clock offset at receipt (`X-Server-Time` minus the device clock, 0 without the
  header) in the tab store under one key (sessionStorage via `lib/tab-store.ts`, never the URL, cleared on sign-in).
  The sign-up token lives in memory only (a module variable): a reload on `/signup` returns to `/login`.
- **Countdowns** (resend, lock, a 429's wait) turn each absolute time into ms left on the server's clock
  (`time − (Date.now() + offset)`), or take `Retry-After`, and are shown m:ss off the app's shared second ticker
  (`useNow`). A skewed device clock changes nothing: the offset was taken from the same answer.
- **`next`** rides in the URL across A1 → `/login` → `/login/code` → `/signup` (`withNext()` from the gate's
  `safeNext`); signing in makes the gate send the user on, so no screen navigates after `signIn`.
- **A2:** BackBar (→ `/welcome`, with `next`) and the language toggle; title, sub, the kit's PhoneField (`### ### ###`,
  pasted `0911…`, `+251911…`, `251911…` and spaces normalise; valid = 9 digits, first in `config.phone.leadingDigits`);
  help `phHelpOk`, error `phHelpBad` once 9 digits are wrong (or on 422 VALIDATION: the phone is the only field the
  user controls); Send code (kit Button, disabled until valid, busy while sending, the field locked) →
  `POST /auth/otp/request {phone, channel: "sms", locale}` → 202 → the state → `/login/code`. 429 RATE_LIMITED: the
  wait from `Retry-After`; 429 OTP_LOCKED: the time to `lockedUntil`; `newHere`, the legal line.
- **A3** (no phone in the state → `/login`): BackBar → `/login`; title, "We sent it by SMS to +251 911 234 142" (the
  user's own number: rule 9 allows it on A2/A3; `checkScreen()`'s `ownPhone`) and Change; **OtpInput**
  (`features/auth/components/otp-input.tsx`): `config.otp.codeLength` boxes 56 px over one hidden
  `<input autocomplete="one-time-code" inputmode="numeric">`, paste fills all, WebOTP where supported (aborted on
  leave), auto-submit once on the last digit; Verify. `POST /auth/otp/verify {phone, code}` with one key per code (a
  v4 UUID), the same key after a lost answer (NETWORK, 5xx, the busy 503 after `Retry-After`). SIGNED_IN →
  `session.signIn` (the gate takes the user on); PROFILE_REQUIRED → the token in memory → `/signup`. 400 INVALID_CODE
  → red boxes, cleared, focus kept, the tries-left line; 400 CODE_EXPIRED → the expired line and resend; 429
  OTP_LOCKED → the lock's countdown, then `/login`. Resend: "ask again in m:ss" until `resendAvailableAt`, then "Didn't
  get a code?" + Send SMS again (`otp/request`); Call me only with `config.otp.voice`. The expiry line from
  `config.otp`; the PIN safety line.
- **`toProblem`** (`packages/api/src/problem.ts`, outside `owns`): INVALID_CODE's `triesLeft` and OTP_LOCKED's
  `lockedUntil` (and its `Retry-After`) are kept, as the contract's Problem defines them.

## Part 3 — A4 new account (`/signup`)
- No token in memory → `/login`. No back. Title, sub; **NicknameField** with `useHandleCheck` in a Signup-Token mode
  (`checkHandleQuery(api, handle, signupToken)`: the header, its own key) and **Suggest** (`GET /handles/suggest` with
  the header: each tap takes the next of the three); help line without a built mask; Language (the toggle) and the SMS
  switch (`smsReminders`, on by default); the 18+ CheckCard; Create account (disabled until the tick and a free name).
- `POST /auth/signup {signupToken, handle, locale, smsReminders, isAdult: true, consentVersion:
  config.consent.currentVersion}`, one key (v4), the same key after no answer. 201 → `signIn` (the gate takes the user
  on). 409 HANDLE_TAKEN / 422 HANDLE_INVALID → under the field; 400 SIGNUP_TOKEN_INVALID → `/login` with its line;
  422 VALIDATION → `/config` read again, the box unticked, its line; 429 → `Retry-After`.

## Mocks (`packages/api/src/mocks/areas/auth`)
Stateful, minimal: the mock's code is `123456` (exported for tests); a wrong code counts down `config.otp.maxTries`
(INVALID_CODE with `triesLeft`), the last locks the number for `lockoutS` (OTP_LOCKED with `lockedUntil` and
`Retry-After`); a code past `expiresAt`, used, or never asked → CODE_EXPIRED; a request while locked → OTP_LOCKED. The
sample user's number signs in (SIGNED_IN); any other number gets a sign-up token (PROFILE_REQUIRED). Sign-up checks the
token (SIGNUP_TOKEN_INVALID), the handle (HANDLE_INVALID / HANDLE_TAKEN) and the consent version (VALIDATION).

## Copy
From `docs/handoff/i18n/{en,am}.json` by key, by script. The owner approved (29 Nov, money-copy.md on main d5e1934) the
placeholders in `resendIn`, `expiry`, `cdHelpBad` (with the one-try form), `nickHelp`'s first sentence only, and the
new lines for RATE_LIMITED, OTP_LOCKED, SIGNUP_TOKEN_INVALID on `/login`, the stale consent version and A4's SMS
switch; their Amharic is the lane's draft, marked TODO(am-review) (report.md § Copy).

## Screens and states (parts 2–3)
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2AuthPhone | `/login` | empty, valid, sending | typed; `/auth/otp/request` held | login-empty, -valid, -sending |
| V2AuthPhoneError | `/login` | error, rate-limited | 9 wrong digits; 429 RATE_LIMITED | login-error, -limited |
| V2AuthCode | `/login/code` | typing, filled | after a 202 | code-typing, -filled |
| V2AuthCodeError | `/login/code` | wrong code, locked | a wrong code; the third | code-wrong, -locked |
| V2AuthCodeResend | `/login/code` | expired with resend | CODE_EXPIRED after the resend wait | code-expired |
| V2AuthProfile | `/signup` | default, taken, invalid, ticked | a new number's token | signup-default, -taken, -invalid, -ticked |

## Files (parts 2–3)
`app/login/page.tsx`, `app/login/code/page.tsx`, `app/signup/page.tsx`; `features/auth/{login-state.ts,
login-screen.tsx, code-screen.tsx, signup-screen.tsx, phone.ts, use-countdown.ts}` and `components/otp-input.tsx`, each
with its test; `features/handle/{use-handle-check.ts,nickname-field.tsx}` (the Signup-Token mode; outside F33's
`owns`, listed here); `packages/api/src/queries/auth.ts`; `packages/api/src/problem.ts` (two extras; outside `owns`);
`packages/api/src/mocks/areas/auth/**`, and outside `owns` `packages/api/src/mocks/respond.ts` (the two extras in
`ProblemExtras`) and `packages/api/src/mocks/index.ts` (exports `MOCK_OTP_CODE`); `packages/i18n/src/messages/auth/*`; `lib/page-messages.ts` (the three pages);
`lib/session-gate.tsx` (`withNext`); `routes.ts` (the three rows); `features/auth/welcome-screen.tsx` (the phone link
keeps `next`); `features/auth/components/{auth-top-bar,legal-line,switch}.tsx`, `features/auth/{timed.ts,
use-with-next.ts}`; `e2e/{auth.spec.ts,auth.ts,live-backend.smoke.ts,routes.ts,check-screen.ts,welcome.ts}` and, one line
each for `/signup` landing on `/login` in the loops, `e2e/check-screen.spec.ts` (its sample number moved to 911 555 142: A2's approved line now has the copy's example
911 234 142, which `checkScreen()` allows by design), `e2e/{routes.spec.ts,messages.spec.ts,smoke.spec.ts,live-build.spec.ts}` (outside `owns`; live-build: a live build
starts signed out, so a protected route lands on A1 with `next`, A3/A4 without their state on A2, A1 on itself; smoke.spec also opens each route through
`presetLocale` now, so a signed-out route opens signed out). The gate leaves every sign-in page (A1–A4) alone on a
failed telebirr sign-in: they are where it is recovered from.

## Acceptance criteria → tests (parts 2–3)
| AC | test | how |
|---|---|---|
| 1 | `phone.test.ts` | the five inputs → `911 234 142` and `+251911234142`; `812345678`, `91234` invalid |
| 2 | `login-screen.test.tsx` | the phone never in `location.href`; RATE_LIMITED and OTP_LOCKED show their times |
| 3 | `otp-input.test.tsx` | paste fills; the last digit submits once; a wrong code clears and keeps focus; WebOTP fills and submits, aborted on leave |
| 4 | `code-screen.test.tsx` | one key per code, the same after a lost answer; triesLeft 2 and 1 in en and am; the lock from `lockedUntil` with a skewed clock; resend after `resendAvailableAt`; no voice while off |
| 5 | `signup-screen.test.tsx` | check and suggest send `Signup-Token`; each reason's line; Create waits for the tick; the body (`smsReminders`, the consent version, never `newDropAlerts`); SIGNUP_TOKEN_INVALID → `/login` |
| 9 | `e2e/auth.spec.ts` | every row above, en + am, `checkScreen()` (`ownPhone` on `/login*`) |
| 10 | gate | plan §4; the real-backend smoke signs in and signs up a fresh number |

## Risks
Security: the phone only in the tab store and on A2/A3 (the user's own), never in the URL or a log; the code and the
sign-up token never stored; one v4 key per code and per sign-up. Live/clock: countdowns on the server's offset or
`Retry-After`, the shared ticker only. Bundle: the three pages lazy by route.

## Out of scope
Telebirr login and linking (phase 2), voice codes (off in phase 1: Call me renders only with the flag), "log out of
every device".
