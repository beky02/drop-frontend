---
id: F74
title: "F12i's minors outside the live client: the session's restore and C2 bound, the release check's loopback spellings, the money tests, the wallet comment, test hygiene"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # now, while F75b waits for its final verify on AC; the live client's minors go to F76 (the PM, 5 Dec 2026)
depends_on: [F12i]
frames: []
touches_money: true # tests only (N1, N2, N4/Q2) and a comment (N3): no money logic changes
touches_live: false
touches_ui: false
touches_api: false
touches_security: true # the session (SEC-M1–M3), the release check (SEC-M4)
owns:
  - docs/tasks/F74/**
  - apps/miniapp/src/lib/session.ts # SEC-M1, SEC-M2/Q6, SEC-M3
  - apps/miniapp/src/lib/session.test.ts # and Q5's test title
  - scripts/api-mode.mjs # SEC-M4: resolveApiBase checks the parsed hostname
  - scripts/api-mode.test.mjs
  - apps/miniapp/src/features/join/pay-tap.test.ts # N1: the latch's 400 ms cap
  - apps/miniapp/src/features/auth/code-screen.test.tsx # Q7: one longTimers()
  - apps/miniapp/src/features/auth/login-screen.test.tsx # Q7
  - apps/miniapp/src/test/** # Q7's shared helper, if it lands there
  - e2e/connection-room.spec.ts # Q4: the app's session key, not a literal (:609)
  - e2e/live-backend.smoke.ts # Q4 only (:849-853)
  - "after F75b merges (its files): features/drop/detail-sheet-back.test.tsx (N2, N4/Q2), packages/api/src/queries/wallet.ts (N3: the comment only)"
---
# F74 — F12i's minors outside the live client

**Read first:** `docs/tasks/F12i/report.md`'s findings table (rows SEC-M1 … Q9, file:line there) and its "Follow-ups"; BACKLOG §4
"From F12i".

## Scope
1. **Session** (`lib/session.ts`):
   - **SEC-M1:** an anonymous tab's sign-in overwrites another tab's kept login with no revoke or logout post. F63 D3
     pinned it as intended. Revoke the replaced login's refresh token if that's a small change (one call, the same
     path F70's logout uses); otherwise keep it and record why in `plan.md`. The PM's call: prefer the revoke.
   - **SEC-M2/Q6:** `restore()` checks `loggedOut` as its comment says, and `signOut`'s local `loggedOut` no longer
     shadows the set.
   - **SEC-M3:** C2's 28 s bound is re-checked after the sleep, so a backgrounded WebView doesn't resend past it (fail
     closed, as today).
   - **Q5:** SEC4's renamed test's title matches what it asserts (< 30 s).
2. **The release check** (SEC-M4, `scripts/api-mode.mjs`): `resolveApiBase` checks the parsed hostname, so every loopback
   spelling (`127.1`, decimal and hex forms, `[::]`, `*.localhost`, …) is refused in a release build.
3. **Money tests and the comment:**
   - **N1:** a test for the tap latch's 400 ms cap.
   - **N2:** MN2's test anchors the server's balance before its check.
   - **N4/Q2:** Q2's test shows the JOIN_CLOSED answer applied (the closed copy).
   - **N3:** `wallet.ts`'s comment: drop "errs low (only credits)" and "by SMS", which are wrong.
   - N2, N4/Q2 and N3 are in F75b's files: do them after F75b merges (merge main in first).
4. **Test hygiene:**
   - **Q7:** one `longTimers()` with one self-test, shared by the two auth tests.
   - **Q4:** the two remaining literal `"drop.session"` keys read the app's key (`connection-room.spec.ts:609`, the smoke's
     `:849-853`).

Out: the live client's minors (L1, L2, L3/Q1, contract N1 and N2, Q8, Q9) go to F76: they're in `lib/live.tsx`,
`packages/live` and `diagnostics.ts`, which F75 and F76 own. N3 (contract) is answered: no request.

## Acceptance criteria
1. Each item fixed and proven red then green, or, for SEC-M1 only, kept with its reason in `report.md`.
2. No behaviour change beyond the session's three fixes and the release check.
3. `pnpm verify` green on AC; the smoke (the session).

## Notes
- Size S–M (~2 h). Reviewers: security-reviewer (lead), money-reviewer (tests only), quality-reviewer, spec-verifier.
