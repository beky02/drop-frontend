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
| code-screen.test "locked: counts down…" (its last minute, review S1) | the lock line always a countdown | red |
| login-screen.test "a 90 s wait…" read a second at a time (review Q5) | `> 60`; minutes rounded down | red, both ("1:00" appears; starts at "1 minute") |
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

## Final verify (HEAD 880419cb, main 678bd453 merged with F50's 0.13.30, under the lock)
| check | result |
|---|---|
| `pnpm verify` | PASS (exit 0), no flaky test |
| `pnpm check` | turbo 30/30 (miniapp 1,902), root 251, i18n, generated types, format, static export |
| size-limit | PASS: largest `/drop/live` 284.73, `/drop` 284.42 kB gzipped (limit 290) |
| Playwright | live 67, static 967, dev 2 |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1: a test per line (40 minutes en and am, 1 minute, 59 s the countdown, ticking down), each seen failing first; checkScreen on A2's and A3's long waits in en and am | MET | login-state.test (the boundaries); login-screen.test (40 → 30 minutes, 60 minutes, the 90 s steps, the lock); code-screen.test (the lock's last minute, 10 minutes, Amharic, the resend's 1 minute → 0:59, 40 minutes); e2e `login-sms-wait`, `code-locked` (en, am). Each red under its break (Tests proven) |
| 2: `pnpm verify` green; no BLOCKER or MAJOR | MET | the final verify below; the panel: design-match, quality, spec all PASS |

## Review findings
Panel: design-match, quality-reviewer, spec-verifier: all PASS, no BLOCKER or MAJOR. The MINOR fixes are proven red then green and not re-reviewed.
| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| D1 | design-match | MINOR | A3's code shots caught the resend line's one "1 minute" second (its wait starts at 60 s) | fixed in d95926d2: the code states wait for the countdown; the plan's row |
| S1 | spec | MINOR | no test of the lock's last minute or its countdown | fixed in d95926d2: 1 minute → 0:59 before the redirect (red with the lock always a countdown) |
| S2 | spec | MINOR | AC 1's whole-seconds note came in with the code; the 59.0–59.999 s reading isn't the literal "under a minute" | recorded: the lead set the boundary at the plan; under Deviations below |
| Q1 | quality | MINOR | `signInWait`'s countdown branch wasn't the one the screens drew (`left.text`) | fixed in d95926d2: the hook draws `signInWait`'s own text |
| Q3 | quality | MINOR | `waitLine` written twice | fixed in d95926d2: one `useSignInWaitLine()` with one `// reads` comment |
| Q4 | quality | MINOR | the Amharic lock test synced on the mock's log, not the screen | fixed in d95926d2: waits for A3 to clear each wrong code, then the lock line |
| Q5 | quality | MINOR | the 90 s test held only at the ticker's exact phase | fixed in d95926d2: read a second at a time; the lines in order |
| Q2 | quality | MINOR | the whole-second rounding is copied from core-ts's `formatCountdown` | follow-up: a `countdownMinutes` in core-ts (outside owns; golden-tested) |
| Q6 | quality | MINOR | three hand-written ICU plural expansions (e2e `inMinutes`, a unit test, the smoke) | follow-up: one helper (use-intl's `createTranslator`) |

Notes:
- design-match: `login-limited` shows "0:46" for a `Retry-After` of 45 (before F48b, unchanged path: the server-time offset's rounding).
- The Amharic plural's two forms are the same ("# ደቂቃ"): for the native review.

## Gaps
- **The Amharic lines** are a draft (TODO(am-review) in money-copy §9) until the native review.

## What changed
- A sign-in wait of a minute or more on A2 and A3 reads in minutes, rounded up and ticking down ("Try again in 40 minutes"; an hour is "60 minutes", never "1:00:00"); under a minute the countdown stays.
- The owner's three English lines, built by script; today's lines kept as `…Seconds`; the Amharic drafted for review.

## Deviations from the design
- **59.0–59.999 s left reads "1 minute"** (review S2). The literal "under a minute, the countdown" would draw those as "1:00", since `formatCountdown` rounds up to the second. "1:00" is the clock form the owner moved away from, so the rule works on whole seconds: 60 or more is minutes. The lead set this at the plan, and AC 1's note says so. For the PM to confirm with the owner if wanted.

## Contract requests
None.

## Follow-ups
- A `countdownMinutes(ms)` in core-ts beside `countdownParts`, so the whole-second rounding has one home (Q2).
- One ICU plural helper for tests and e2e (Q6).
- The Amharic lines' native review.
