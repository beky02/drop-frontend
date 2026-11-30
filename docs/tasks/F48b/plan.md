# F48b — plan (auto-approved, lane A, chain mode)

## Understanding
With real SMS, a sign-in wait can last up to an hour, and in Amharic "በ1:00:00" reads as a time of day. The owner said "Yes, use minutes": a wait of a minute or more on A2 or A3 reads in minutes, rounded up and ticking down, e.g. "Try again in 40 minutes". Under a minute, today's live countdown ("0:45") stays. The English lines are approved; the Amharic is drafted here for the native review.

## Doc conflicts and decisions
- **Keys:** the approved keys `auth.phRateLimited`, `auth.otpLocked` and `auth.resendIn` take the minutes lines, which use an ICU plural on `{minutes}`. Under a minute uses new keys `…Seconds` with today's `{time}` lines, en and am copied verbatim (the spec's second option). No new wording.
- **The English, by script:** the approval gives `phRateLimited`'s plural in full and writes the other two as "{minutes, …}". The script expands that from phRateLimited's plural, then checks all three, character by character, against the spec's lines.
- **The Amharic (drafted, TODO(am-review) in money-copy only):** today's line with `{time}` swapped for `{minutes, plural, one {# ደቂቃ} other {# ደቂቃ}}`. Amharic doesn't inflect after a number, as join.joined.doneSub's "15 ደቂቃ" shows. The rows go in money-copy §9.
- **The boundary:** `formatCountdown` rounds up to the second, so the rule works on whole seconds:
  - 60 s or more reads in minutes, rounded up (60 s is "1 minute", 61 s is "2 minutes", 40:00 is "40 minutes", 39:59 still "40 minutes");
  - under 60 s keeps the countdown ("0:59").
  - "1:00" never shows as a countdown.
- **Outside owns:** `e2e/auth.ts` (a helper; the owns' `e2e/auth*.spec.ts` doesn't match it). Its `locked` state asserts the "10:00" countdown, which becomes "10 minutes".

## Design
- **`features/auth/login-state.ts`:** `signInWait(ms)` returns `{ minutes }` when the whole seconds are 60 or more, else `{ time }` (the countdown). It is pure and has no clock of its own; the time left still comes from `useCountdown` (core-ts, the server offset).
- **`login-screen.tsx`** (A2's line) and **`code-screen.tsx`** (A3's lock, limit and resend lines) each choose the key from `signInWait`: the approved key with `{minutes}`, or its `…Seconds` key with `{time}`.
- **i18n:** `auth.{phRateLimited,otpLocked,resendIn}` become the minutes lines (en approved, am drafted); `auth.{phRateLimited,otpLocked,resendIn}Seconds` carry today's lines.

## Screens and states
| frame | route | state | how | screenshot |
|---|---|---|---|---|
| V2Auth A2 | /login | the SMS budget spent: "Try again in 40 minutes" | MSW `otpRequest:INTERNAL` 503, `Retry-After` 2400 | login-sms-wait-{en,am} |
| V2Auth A3 | /login/code | locked: "Try again in 10 minutes" | the code state `locked` | code-locked-{en,am} |
| V2Auth A2 | /login | limited 45 s: the countdown stays | `Retry-After` 45 | login-limited-{en,am} (unchanged) |
| V2Auth A3 | /login/code | the resend line: "1 minute" for the wait's first second (it starts at 60 s), then the countdown | the code states wait for the countdown before their shots (review D1) | code-typing/filled/wrong-{en,am} |

## Files
- `apps/miniapp/src/features/auth/login-state.ts` (+ test): `signInWait`.
- `apps/miniapp/src/features/auth/{login-screen,code-screen}.tsx` (+ tests): the lines.
- `packages/i18n/src/messages/auth/{en,am}.json`: the three minutes lines and the three `…Seconds` lines.
- `docs/v2/money-copy.md`: three rows in §9 with the Amharic draft.
- `e2e/auth.spec.ts`: `login-sms-wait` reads minutes. `e2e/auth.ts` (outside owns): `locked` reads minutes.
- `docs/tasks/F48b/**`.

## Acceptance criteria → tests
| AC | test | proves |
|---|---|---|
| 1 | login-state.test `signInWait` (60 s, 61 s, 40:00, 39:59, 59 s, 0); login-screen.test and code-screen.test (40 min reads "40 minutes" en and am, 1 min "1 minute", 59 s the countdown, the minutes tick down); e2e `login-sms-wait`, `code-locked` (checkScreen, en and am) | red with today's countdown, and with the boundary off by one |
| 2 | `pnpm verify`; design-match, quality, spec | — |

## Risks
- **Copy:** the English by script and checked; the Amharic marked for review; no `TODO(am)` in the messages.
- **Clock:** no new timer; the minutes tick off the shared ticker through `useCountdown`.
- **Live, money, privacy, budget:** untouched.

## Out of scope
- "A code may still arrive" (drop-backend's 503 meanings).
- Any other copy; speed work.

## Sub-tasks
None.
