# F48 plan: the code request's long wait (real SMS, drop-backend B16b)

auto-approved (chain + lane mode, lane B; the PM, 30 Nov 2026: "Start F48 now with `/task F48 auto`"). Branch
`task/F48-sms-long-wait` from local main c05eece.

## Understanding
drop-backend sends real SMS through AfroMessage since B16b. A spent hourly SMS budget answers `POST /auth/otp/request`
with its documented 503 and a `Retry-After` of up to an hour. A refused or timed-out send answers 503 with a 1 s one,
and that SMS may have gone out. drop-backend asks us to show the wait and not ask again blindly. Today A2 (Send code)
maps only RATE_LIMITED and OTP_LOCKED to a wait: a 503 shows the generic error, and Send code works again at once, a
tap straight into the same 503. A3 already shows any 503's wait. This task gives A2 the same wait, proves A2 and A3
with tests and one screen state, and leaves Verify's and sign-up's own busy resend as they are.

## Doc conflicts and decisions
- **D1 The code request is never sent again by itself, short or long (the lead's scope; spec fix):** the spec's "a short
  busy 503 keeps today's single same-key resend" describes Verify (A3) and sign-up (A4). The code request has no
  Idempotency-Key (the contract) and no resend today. A short 503 may follow an SMS that went out (drop-backend's
  `otp.py`: a send with no answer answers `Retry-After: 1` and its code may still arrive; a refused one, 1 s too, surely
  not sent), so a resend could send a second paid SMS and void a code on its way.
  - **The fix:** on A2, as on A3, any 503 with `Retry-After` on the code request shows the existing "limited" wait,
    Send code (A2) and Resend (A3) off until it ends, and nothing is sent by itself.
  - **Unchanged:** Verify's and sign-up's same-key busy resend (up to 3, within `RATE_LIMIT_MAX_WAIT_S`), pinned by
    their existing tests.
  - The ceiling isn't needed for the code request.
- **D2 The wait is relative:** `Retry-After` is a length of time from the answer, so `afterSeconds(retryAfterS, 0)`, as
  RATE_LIMITED uses. No server-clock conversion (only `lockedUntil`, an instant, needs one).
- **D3 Sign-up (scope 2):** not applicable. A4 never asks for a code; `signup-screen` stays as it is.
- **D4 The mock:** no handler change. The existing scenario `otpRequest:INTERNAL` takes `{ status: 503, retryAfterS:
  2400 }` (scenarios.ts). The e2e state uses it through `window.__dropMocks.use`.
- **D5 The screen state** is in `e2e/auth.spec.ts` itself (the spec's `owns`). `e2e/auth.ts`'s state lists are not
  this task's.
- **D6 Copy:** the existing line "Too many codes for now. Try again in {time}." (`auth.phRateLimited`, en and am). It
  reads as if the user asked too often, while the cause is the server's SMS budget. No new copy here (the spec). A
  better line is the owner's, through the PM.
- **D7 Reviewers:** security, quality, spec, contract-keeper (the spec), plus design-match for the one state
  (`touches_ui`).
- **Asked of the PM (not blocking):** D1 (the spec's short-503 wording), D6 (the copy).

## Design
- `features/auth/login-screen.tsx` `waitOf`: a problem `UNKNOWN` with `retryAfterS` (toProblem's 503 INTERNAL with
  `Retry-After`; never read from `detail`) → `{ kind: "limited", until: afterSeconds(retryAfterS, 0) }`. Without
  `Retry-After` it stays the generic error.
- `features/auth/code-screen.tsx`: unchanged (its `outcomeOf` already maps it). Pinned by tests.

## Screens and states
| frame | route | state | how a test reaches it | screenshot |
|---|---|---|---|---|
| V2Auth (A2) | `/login` | the SMS budget spent: "Try again in 40:00", Send code off | `otpRequest:INTERNAL` `{ status: 503, retryAfterS: 2400 }` | `login-sms-wait-{en,am}` |

## Files
- `apps/miniapp/src/features/auth/login-screen.tsx`: `waitOf` (D1).
- `apps/miniapp/src/features/auth/login-screen.test.tsx`, `code-screen.test.tsx`: the tests.
- `e2e/auth.spec.ts`: the screen state.
- `docs/tasks/F48/{spec,plan,report}.md`.

## Acceptance criteria → tests
| AC | proof |
|---|---|
| 1 | `login-screen.test.tsx`: "503 with a long Retry-After (the SMS budget spent)…" (the wait, Send code off, nothing sent while it runs; on again after); "503 with a 1 s Retry-After…" (the wait, no resend by itself); "503 without Retry-After…" (the generic error). `code-screen.test.tsx`: "Resend answered 503 with a long Retry-After…" (the wait, Resend, the boxes and Verify off, nothing more sent); Verify's busy resend with the same key is pinned by the existing test. Each red first, or red with its rule broken. |
| 2 | the final `pnpm verify`; the panel (D7) |

## Risks
- **Security:** no tap loop against the SMS budget (the button stays off for the wait). No account enumeration (the
  budget is global: every number gets the same 503). The wait lives in the screen's memory: a reload forgets it, and
  the server refuses again before any SMS.
- **The clock:** relative waits, on `useCountdown` (recomputed from the clock, right after the WebView sleeps).
- **Copy:** D6.

## Out of scope
New copy; the sender name; staging config; Verify's and sign-up's resend; speed work. A3 after its code request's 503:
the contract says the last code is void either way (review C1), so the boxes stay off for the wait, which is right; to
also clear them and the verify key, and offer only Send SMS again after it, is a follow-up.

## Sub-tasks
None.
