# F33 — report

F33 is one task again (the owner, 29 Nov 2026). Part 1's report (the session, the gate, A1, the consent view,
logout): `docs/tasks/F33a/report.md`. This file covers parts 2–3 (A2, A3, A4) and the whole task's gate and review.

## Review brief (the whole of F33)
- **Part 1** (`docs/tasks/F33a/report.md`): the phase-1 session (`lib/session.ts`: start anonymous, `signIn`,
  `signOut` + bounded logout also with a rotated token, a refused refresh signs out, a late refresh never re-adopts;
  SEC1–SEC3), the gate (`lib/session-gate.tsx`: protected list, `safeNext`, consent → `/welcome?next=`, sign-in pages
  left alone on an error), A1, the consent view (busy 503 resent with the same key), Me's Log out.
- **Part 2**: A2 (`login-screen.tsx`, `phone.ts`), A3 (`code-screen.tsx`, `components/otp-input.tsx`); the login state
  (`login-state.ts`: phone and times in the tab store, the sign-up token in memory), server-clock countdowns
  (`use-countdown.ts` on core-ts, `timed.ts` for `X-Server-Time`), `next` carried through (`use-with-next.ts`).
- **Part 3**: A4 (`signup-screen.tsx`), the handle check's Signup-Token mode (`packages/api/src/queries/auth.ts`,
  `features/handle/use-handle-check.ts`).
- **Mocks**: stateful auth (`packages/api/src/mocks/areas/auth`: code 123456, tries, lock, expiry, sign-up tokens);
  `toProblem` keeps `triesLeft`/`lockedUntil`.
- **Risk**: the phone in sessionStorage (spec'd) and on A2/A3 only; the sign-up token never stored; one v4 key per code
  and per sign-up; `next` as an open redirect; countdowns on the server's clock; the gate on every protected route.
- **Owner decisions**: D1 copy (approved), D2 sign-out on a refused refresh, F33 one task again. **Pending**: the PM's
  copy answers (six am lines are `TODO(am)`, so six am screenshots fail `checkScreen()` until then).
- **Not done**: telebirr login and linking (phase 2), voice codes (off), log out of every device.

## Copy (the owner, 29 Nov 2026; money-copy.md on main d5e1934)
The handoff's lines are copied by key, by script; the four number swaps (`resendIn`, `expiry`, `cdHelpBad`,
`nickHelp`) were made by script on the handoff's text in both languages. The new lines' Amharic was drafted by the lane
from phrases the app already ships (ማስታወሻዎች, እንደገና ይሞክሩ, ጊዜው አልፏል, ያስገቡ, የተሳሳቱ), for money-copy.md:

| key | en (approved) | am (draft) | note |
|---|---|---|---|
| `auth.cdHelpBad` (one try) | That code isn't right. You have 1 try left. | ኮዱ ትክክል አይደለም። 1 ሙከራ ቀርቶዎታል። | the handoff's sentence with 1 (ICU `plural, other {#}`). TODO(am-review) |
| `auth.phRateLimited` | Too many codes for now. Try again in {time}. | ለአሁን ብዙ ኮዶች ተጠይቀዋል። በ{time} ውስጥ እንደገና ይሞክሩ። | A2, 429 RATE_LIMITED. TODO(am-review) |
| `auth.otpLocked` | Too many wrong codes. Try again in {time}. | ብዙ የተሳሳቱ ኮዶች ገብተዋል። በ{time} ውስጥ እንደገና ይሞክሩ። | A2/A3, 429 OTP_LOCKED. TODO(am-review) |
| `auth.signupExpired` | That took too long. Enter your number again for a new code. | ጊዜው አልፏል። አዲስ ኮድ ለማግኘት ቁጥርዎን እንደገና ያስገቡ። | A2 after SIGNUP_TOKEN_INVALID. TODO(am-review) |
| `auth.consentChanged` | The terms were updated. Tick the box again to accept them. | ደንቦቹ ተሻሽለዋል። ለመቀበል ሳጥኑን እንደገና ምልክት ያድርጉ። | A4, 422 VALIDATION (an old consent version). TODO(am-review) |
| `auth.smsLabel` | SMS reminders | የSMS ማስታወሻዎች | A4's switch (`smsReminders`); kept apart from Me's "Drop alerts" የጨረታ ማሳወቂያ. TODO(am-review) |
| `auth.smsSub` | A text before a drop you joined starts | የተቀላቀሉት ጨረታ ከመጀመሩ በፊት የሚላክ SMS | O14: drop starts only. TODO(am-review) |

## Tests proven (parts 2–3)
Each test went red with the break named, then green with it undone.

| test | what was broken |
|---|---|
| phone › 0911234142 shows 911 234 142 and sends +251911234142 | a leading 0 kept as a digit |
| login-screen › sends the number in the body only — never the URL … | the number put in A3's URL |
| login-screen › 429 RATE_LIMITED: its Retry-After counts down … | RATE_LIMITED not read as a wait |
| login-screen › 429 OTP_LOCKED: the time to lockedUntil on the server's clock … | the answer's server-clock offset ignored |
| otp-input › a paste fills every box … once | non-digits kept |
| otp-input › typed digit by digit: the last one submits, once … | the code handed over on every complete change |
| otp-input › WebOTP's code fills and submits; leaving the screen aborts the wait | no abort on unmount |
| code-screen › a lost answer: the same code goes again with the same key … | a new key on every send |
| code-screen › wrong codes in en: … focus stays, triesLeft reads right | the input disabled while checking (focus lost); `triesLeft` fixed at 2 |
| code-screen › locked: counts down to lockedUntil on the server's clock … | the offset ignored |
| code-screen › resend only after resendAvailableAt … no Call me while voice is off | resend always offered; Call me always shown |
| signup-screen › the check and Suggest send the Signup-Token header, and no session | the header dropped from the check |
| signup-screen › Create account waits for the tick and a free name; the body … | the tick not required; `smsReminders` always true |
| signup-screen › SIGNUP_TOKEN_INVALID: back to A2 … | no navigation on the refusal |
| signup-screen › an older consent version (422 VALIDATION): unticked … | the box left ticked |
| code-screen › a new number gets a sign-up token … and goes to A4 | the "leaving" guard removed: clearing the tab sent the user to /login after /signup |
