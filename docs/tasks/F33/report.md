# F33 — report

F33 is one task again (the owner, 29 Nov 2026). Part 1's report (the session, the gate, A1, the consent view,
logout): `docs/tasks/F33a/report.md`. This file covers parts 2–3 (A2, A3, A4) and the whole task's gate and review.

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
