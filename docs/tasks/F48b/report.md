# F48b — report (sign-in waits in minutes)

## Review brief
- **The rule** (`features/auth/login-state.ts` `signInWait`): it works on whole seconds, as core-ts `formatCountdown` rounds them up.
  - 60 s or more reads in minutes, rounded up: 40:00 and 39:59 are "40 minutes", 60 s is "1 minute", an hour is "60 minutes", never "1:00:00".
  - Under 60 s keeps the countdown ("0:59"), so "1:00" never shows.
  - The minutes tick down off the shared ticker through `useCountdown` (core-ts, the server offset); no new timer.
- **The lines:** A2 (`login-screen.tsx`) and A3 (`code-screen.tsx`: the limit, the lock, the resend) each pick the approved key with `{minutes}` or its `…Seconds` twin with `{time}`.
- **The copy:**
  - `auth.{phRateLimited,otpLocked,resendIn}` carry the owner's minutes lines. The English was built by script from money-copy's approval (`{minutes, …}` expanded from phRateLimited's plural) and checked char by char against the spec.
  - The `…Seconds` keys keep today's lines, en and am verbatim.
  - The Amharic is drafted ("# ደቂቃ", as "15 ደቂቃ" elsewhere) into three money-copy §9 rows marked TODO(am-review); there is no `TODO(am)` in the messages.
- **Outside the spec's first owns:** `e2e/auth.ts` (the `locked` reacher; the lead added it at the plan).
- **Not done:** "a code may still arrive" (drop-backend's 503 meanings); any other copy.

## Tests proven
| test | what was broken | result |
|---|---|---|
| login-state.test `signInWait` "60000 ms reads in minutes", "59001 ms…", and the screens' "a 90 s wait: 2 minutes, then 1 minute…", "resend only after resendAvailableAt…" | the boundary off by one (`> 60`) | red, 4 |
| login-state.test "2399000 ms…", "61000 ms…", and "a 90 s wait…" | minutes rounded down | red, 3 |
| every minutes test (the 40-, 60- and 10-minute waits, the 90 s steps, the lock in Amharic, the boundaries) | always the countdown (today's) | red, 12 |
| e2e `login-sms-wait-{en,am}`, `code-locked-{en,am}` | — (the countdown's text before F48b no longer matches) | green on the minutes lines; checkScreen in en and am |

## Self-review
- **Server is right, money, idempotency:** untouched.
- **Clock:** no new timer; minutes from core-ts's `remainingMs` and `formatCountdown`'s whole seconds; nothing in core-ts changed.
- **New values:** `signInWait` feeds only the three wait lines; the expiry line is unchanged.
- **Async tests:** each wait test waits for its line; the Amharic lock waits for each verify in the mock's log.
- **Copy:** the English approved and built by script; the Amharic drafted and marked; the i18n check passes (the `…Seconds` keys named where they are read).
- **Screens:** A2's and A3's long waits in en and am.
- **Docs:** the plan's Files and AC→tests match.

## Screens
| frame | state | am | en | matches? |
|---|---|---|---|---|
| V2Auth A2 | the SMS budget spent (40 minutes) | `login-sms-wait-am.png` | `login-sms-wait-en.png` | yes: "በ40 ደቂቃ ውስጥ" / "Try again in 40 minutes", no clock |
| V2Auth A3 | locked (10 minutes) | `code-locked-am.png` | `code-locked-en.png` | yes: "በ10 ደቂቃ ውስጥ" / "Try again in 10 minutes" |
| V2Auth A2 | limited 45 s | `login-limited-am.png` | `login-limited-en.png` | unchanged: the countdown |

## Automated gate (lean, HEAD 43bc2c26)
| check | result |
|---|---|
| `pnpm check` | turbo 30/30 (miniapp 1,896), root 251, i18n (every am key with the same placeholders), generated types, format, static export |
| `pnpm build` + `pnpm size` | PASS: largest `/drop/live` 284.77 kB (unchanged); `/login` 267.62, `/login/code` 268.02 kB gzipped (limit 290) |
| `pnpm build:mock` + e2e `auth.spec.ts` | PASS, 40 (A1–A4 in en and am, checkScreen) |
