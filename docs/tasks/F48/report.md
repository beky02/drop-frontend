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
| final | `pnpm verify` | (after review) |

## Acceptance criteria
| AC | status | evidence |
|---|---|---|
| 1 | done | A2: "503 with a long Retry-After…", "…an hour's…", "…a 1 s Retry-After…" (red before the fix, green after); A3: "Send SMS again answered 503 with a long Retry-After…" (red with its 503 branch removed); a short busy Verify still resends once with the same key: the existing "a busy 503 (INTERNAL + Retry-After…)" test |
| 2 | pending | the final `pnpm verify`; the panel |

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
(after the panel)

## Gaps
- drop-backend's local `make dev` keeps `SMS_MODE=sink`, so the real budget 503 can't be reached by the smoke; the
  mock's scenario proves the path, and staging is F12b's.

## Follow-ups (for the PM's backlog)
- Copy (D6): "Too many codes for now. Try again in {time}." reads as the user's fault for the server's SMS budget; a
  line for "we couldn't send a code just now" is the owner's call.

## Contract requests
None.
