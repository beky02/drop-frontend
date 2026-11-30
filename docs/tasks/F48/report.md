# F48 report: the code request's long wait (real SMS, drop-backend B16b)

## Review brief
- **What:** `features/auth/login-screen.tsx` `waitOf`. The code request's 503 with `Retry-After` (INTERNAL, read from
  the status and the header, never `detail`) shows the existing "limited" wait, short or long, as A3's `outcomeOf`
  already does. Send code is off until the wait ends, and nothing is sent by itself. Without `Retry-After` it stays the
  generic error.
- **Tests:**
  - `login-screen.test.tsx`: 40:00, 1:00:00 and a 1 s wait, each with one request only, and the generic error without
    the header.
  - `code-screen.test.tsx`: A3's Send SMS again answered with the long wait (pins today's code).
  - `e2e/auth.spec.ts`: `login-sms-wait-{en,am}` through the mock's own `otpRequest:INTERNAL` scenario with
    `{ status: 503, retryAfterS: 2400 }`. No mock code changed (D4).
- **Where the risk is:** the sign-in path. No tap loop against the SMS budget, and no resend that could send a second
  paid SMS: the code request has no key, and a 1 s 503 may follow an SMS that went out.
- **Decisions:** auto-approved plan.
  - D1: the code request is never resent by itself, short or long. The spec's "a short busy 503 keeps today's single
    same-key resend" is Verify's and sign-up's, unchanged.
  - D3: sign-up asks for no code, so A4 is unchanged.
  - D6: the existing copy; a better line is the owner's, through the PM.
- **Not done:** new copy; staging config; Verify's and sign-up's resend; A3's verify key after a failed code request.

## Automated gate
| check | command | result |
|---|---|---|
| unit, red | `vitest run src/features/auth -t "503"` before the fix | FAIL as meant: A2's three waits weren't shown |
| unit | `vitest run src/features/auth` | PASS, 84 |
| e2e (area) | `playwright test --project=static e2e/auth.spec.ts` (mock build) | PASS, 40 (with `login-sms-wait-{en,am}`) |
| unit + lint + types + golden + i18n | `pnpm check` | PASS (miniapp 1,878; root 251) |
| live build, size | `pnpm build`, `pnpm size` | PASS; the largest route 284.81 kB, `/login` 267.35 kB |
| final | `pnpm verify` under the lock, after merging main fa0f098 (F47's 0.13.29) | PASS: e2e live 67, static 962, dev 2 (1 flaky, below); unit miniapp 1,884, root 251; build; size, the largest route 284.78 kB |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | A2: "503 with a long Retry-After…", "…an hour's…", "…a 1 s Retry-After…" (red before the fix, green after); A3: "Send SMS again answered 503 with a long Retry-After…" (red with its 503 branch removed); a short busy Verify still resends once with the same key: the existing "a busy 503 (INTERNAL + Retry-After…)" test |
| 2 | done | the final `pnpm verify` green; the panel: Q1 (MAJOR) rejected with its contract source, every MINOR fixed or a follow-up |

## Tests proven
| test | how it went red |
|---|---|
| A2's three 503 waits | before the fix (no wait shown); and with A2 resending the code request once by itself: all three red (two requests) |
| A2 "503 without Retry-After…" | `waitOf` making up a 1 s wait for any 503: red |
| A3 "Send SMS again answered 503…" | `outcomeOf`'s 503 branch removed: red |

## Screens
| frame | state | am | en | matches |
|---|---|---|---|---|
| V2Auth (A2, V2AuthPhoneError's limited line) | the SMS budget spent | `login-sms-wait-am.png` | `login-sms-wait-en.png` | yes: the existing limited line in red ("40:00"), Send code off |

## Review findings
Five reviewers (security, quality, spec, contract-keeper, design-match): all PASS but quality (FAIL on Q1, rejected
below with its source).

| id | reviewer | severity | summary | decision |
|---|---|---|---|---|
| Q1 | quality | MAJOR | A3: Send SMS again's long 503 locks the boxes and Verify for the wait, though the first code may still arrive | rejected: the contract's 503 says "either way the last code is void" (openapi `/auth/otp/request` 503; drop-backend `otp.py`: the new code replaced the last one, and a surely-unsent one is voided too), so during a budget wait no code is left to type; the lockout is right. Clearing the boxes and the key and offering only Send SMS again is a follow-up (C1) |
| S1 / Q2 | spec, quality | MINOR | A3's test stopped 10 min into a 40 min wait | fixed in this round: to its end (Send SMS again back, still [202, 503]); red with a resend after Retry-After |
| C1 | contract | MINOR | the plan said the contract doesn't void the last code | fixed (plan); the A3 clean-up is a follow-up |
| C4 | contract | MINOR | "a refused or timed-out send may have gone" | fixed: a refused send is surely not sent; a timeout's may arrive |
| Q4 | quality | MINOR | the e2e's request count, read at once, proved nothing | fixed: dropped (the unit tests prove it) |
| Q3 | quality | MINOR | A2's `waitOf` and A3's `outcomeOf` map the same waits twice | follow-up (one `codeRequestWaitOf` in login-state.ts) |
| C2 | contract | MINOR | `packages/api` problem.ts / retry.ts comments say a Retry-After 503 always "changed nothing" | follow-up (outside this task's files): the code request's can mean something changed |
| S2 | spec | MINOR | tests and fix in one commit | noted: the red is recorded here and was re-checked against main's code |
| S3 | spec | NOTE | no named 2400 s preset | as planned (D4): the generic scenario with its option |
| Q5 | quality | NOTE | the hour test repeats the 40 min one | kept: it pins the 1:00:00 the screen shows |

Notes for the owner, through the PM (copy, D6):
- security SEC-N2: after a 1 s 503 whose SMS may arrive, "Too many codes for now" invites a re-tap that sends a second
  paid SMS and voids the code on its way.
- design-match N1: in Amharic "በ1:00:00" can read as a time of day (Ethiopian 1:00 is 7 am); a minutes form ("in 40
  minutes") for long waits.
- contract-keeper: a line saying "not sent" or a route to A3 for a maybe-sent code would need drop-backend to tell the
  503's meanings apart (a reason field); none is needed for F48 as built.

## Gaps
- Flaky in the final verify, passed on retry: `e2e/connection-screens.spec.ts` "conn-wait-replaced-retrying-en" (F43c's
  4409 Try again, lane A's file; F48 touches nothing it runs).
- drop-backend's local `make dev` keeps `SMS_MODE=sink`, so the real budget 503 can't be reached by the smoke; the
  mock's scenario proves the path, and staging is F12b's.

## Follow-ups (for the PM's backlog)
- Copy (D6 and the notes above): the line for the SMS budget's wait, its minutes form, and the maybe-sent 503; the
  owner's call.
- A3 after its code request's 503: clear the boxes and the verify key, offer only Send SMS again after the wait (C1).
- One `codeRequestWaitOf` shared by A2 and A3 (Q3).
- `packages/api`'s Retry-After comments: the code request's 503 can mean something changed (C2).

## Contract requests
None.
