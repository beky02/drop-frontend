---
id: F48
title: "Real SMS (drop-backend B16b): the code request's 503 with a long Retry-After shows the wait on A2 and A3, never a blind retry"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F44 (the PM, 30 Nov 2026)
depends_on: [F44] # the lane's order only
backend: [B16b]
frames: ["V2Auth"]
touches_money: false
touches_live: false
touches_ui: true # the wait shown (existing "limited" copy)
touches_api: true
touches_security: true # the sign-in path
owns:
  - apps/miniapp/src/features/auth/{login-screen,code-screen,login-state,signup-screen}.ts*
  - apps/miniapp/src/features/auth/**/*.test.ts*
  - packages/api/src/mocks/areas/auth/** # a scenario for the budget-spent 503 with a long Retry-After
  - e2e/auth*.spec.ts
  - docs/tasks/F48/**
---
# F48 — Real SMS: the code request's long wait

**Read first:** drop-backend's B16b report (merged 1d7fe15, no contract change); `contracts/openapi.yaml`
`/auth/otp/request` 503 ("INTERNAL: the SMS couldn't be handed over, so ask again after `Retry-After` … | the server
is briefly busy"); `features/auth/{login-screen,code-screen}.tsx` (`waitOf`, `outcomeOf`, the busy-503 resend);
`packages/api` `RATE_LIMIT_MAX_WAIT_S`.

## Goal
Integration first (the owner, 30 Nov 2026). drop-backend now sends real SMS through AfroMessage (staging, once the owner
sets its token and the two hourly SMS budgets). A spent hourly budget or a refused send answers the code request with
its documented 503 and a `Retry-After` that can be long, up to an hour. drop-backend's ask: show the wait, don't retry
blindly. Today A2 (`login-screen`) maps only RATE_LIMITED and OTP_LOCKED to a wait; a 503 falls to the generic error,
and a busy-503 resend may wait out a long `Retry-After` silently or tap again into the same 503.

## Scope
1. On A2 (Send code) and A3 (Resend / Call me again), a 503 with `Retry-After` above the busy-resend ceiling
   (`RATE_LIMIT_MAX_WAIT_S`) shows the existing "limited" wait until that instant on the server's clock, with the button
   off until then; no automatic resend past the ceiling. A short one (busy) keeps today's single same-key resend.
2. Sign-up (A4) if it sends a code the same way.
3. A mock scenario for the budget-spent 503 (`Retry-After: 2400`), en and am, `checkScreen()` on the wait.

Out: any new copy (the "limited" lines exist; if the wait needs different words, draft them for the owner through the
PM); the sender name (the owner's, with AfroMessage); staging config (drop-backend and the owner); speed work.

## Acceptance criteria
1. A test each: a long 503 on A2 and on A3's resend shows the wait and sends nothing more until it ends; a short busy
   503 still resends once with the same key; each seen failing first.
2. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: security, quality, spec, contract-keeper.

## Notes
- Size S (~45 min–1 h).
