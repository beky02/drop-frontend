---
id: F72
title: "F12h's minors and the small leftovers in one task: the replaced login's other tabs, a logout while waiting for the lock, the retry's 503 waits, the tap latch's clock, the legal links' targets, test hygiene"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # now, beside F71 on lane A (no shared files); F62 after F71 on lane A (the PM, 4 Dec 2026)
depends_on: [F12h]
frames: ["V2Auth"]
touches_money: true # MN1's comment, MN2's assertion (no money logic changes)
touches_live: false
touches_ui: true # the legal links' targets
touches_api: false
touches_security: true # the session: SEC-N1, SEC-N2, C2; the release check's loopback pattern
owns:
  - apps/miniapp/src/lib/session.ts # SEC-N1, SEC-N2, C2
  - apps/miniapp/src/lib/session.test.ts
  - apps/miniapp/src/features/join/pay-tap.ts # m2
  - apps/miniapp/src/features/join/pay-tap.test.ts
  - packages/api/src/queries/wallet.ts # MN1: the comment only
  - apps/miniapp/src/features/drop/detail-sheet-back.test.tsx # MN2
  - apps/miniapp/src/features/drop/drop-detail.tsx # Q2 (the line or its guard)
  - apps/miniapp/src/features/drop/drop-detail.test.tsx
  - apps/miniapp/src/features/auth/login-screen.test.tsx # Q1
  - apps/miniapp/src/features/auth/code-screen.test.tsx # Q1
  - apps/miniapp/src/features/live/room-bid.test.tsx # Q5
  - apps/miniapp/src/features/auth/components/legal-line.tsx # the links' 48 px targets (F70b D1)
  - e2e/api-calls.spec.ts # C1
  - e2e/live-backend.smoke.ts # Q3 only (the storage keys)
  - e2e/auth-stay.spec.ts # Q3
  - e2e/smoke-order.test.ts # Q4
  - e2e/auth*.spec.ts # the signup-consent-am state, if it lives there
  - scripts/api-mode.mjs # F56 SEC4
  - scripts/api-mode.test.mjs
  - docs/tasks/F72/**
---
# F72 — F12h's minors and the small leftovers

**Read first:**
- BACKLOG §4 "From F12h" (each item's file:line is in `docs/tasks/F12h/report.md`'s findings table), "From F70" and
  "From F70b";
- F63's, F68's and F70's reports (the session: the kept token, the Web Lock, the logout channel, the retry window).

## Goal
F12h passed every row, with 15 MINORs left. The owner prefers fixes batched in one task ("All fixes in one task",
3 Dec 2026). This is that batch, run on lane B beside F71.

## Scope
1. **The session (security):**
   - **SEC-N1:** a sign-in that replaces a kept login also posts `{type: "logout", login}` for the replaced login, so
     its other tabs leave at once.
   - **SEC-N2:** a tab still waiting for the lock in `launchRefresh` doesn't launch with a login that was logged out
     meanwhile. Remember logged-out logins for the page's life.
   - **C2:** after a lost refresh answer, the 503 waits on the retry are bounded, so no send lands past the server's
     30 s window. Make SEC4's test title say what it proves.
2. **m2:** the tap latch's `doubleTapLeft()` survives a wall-clock jump back: cap it at `DOUBLE_TAP_MS` or use
   `performance.now()`.
3. **Money, wording and tests only:**
   - **MN1:** reword `queries/wallet.ts`'s comment to the rule since F64 (no interval: a return, the user's action, or
     a mount past its lifetime). No behaviour change.
   - **MN2:** one exact-string assertion that a held join sheet with enough balance still reads "ETB 85 → ETB 75" after
     the 201.
4. **The legal links' targets (F70b D1):** Terms' and Privacy's 48 px targets don't overlap around the "·" on Welcome,
   log in and sign up. Widen the gap or trim the padding toward the dot; the line looks the same.
5. **Test hygiene:**
   - **C1:** e2e (j) answers the registered user's `sub` with snapshot + you, as (e) does.
   - **Q1:** the sign-in tests' `longTimers()` skips only the cache collection's timers.
   - **Q2:** `drop-detail.tsx`'s `if (closing) return;` gets its own test, or goes if it's unreachable.
   - **Q3:** the smoke and `auth-stay.spec.ts` import the storage-key constants.
   - **Q4:** `smoke-order.test.ts` sees backtick and indented steps.
   - **Q5:** F57's BLOCKER test derives its wait from `YOU_WAIT_MS`.
6. **F56 SEC4:** the release check's loopback pattern catches 127/8, 0.0.0.0, `[::1]`, other spellings, and a base not
   ending in `/v1`.
7. **The `signup-consent-am` screen state** (F70): add it to the screens list if it's a one-line addition.

Out:
- m1 (`tightenTimers`): F62, with the frozen-WebView guard.
- Anything in F71's or F62's files: `packages/live/src/**`, `lib/live.tsx`, the drop's queries.
- Try again's countdown during a long Retry-After: the owner's design and copy call.

## Acceptance criteria
1. Tests, each seen failing first:
   - SEC-N1: the replaced login's other tab signs out within a second;
   - SEC-N2: a launch waiting for the lock after a logout doesn't sign in;
   - C2: no retry send after the window;
   - m2: a clock jump back doesn't hold the latch past `DOUBLE_TAP_MS`;
   - MN2's exact string;
   - SEC4's new spellings refused;
   - the legal links' boxes don't overlap (a layout test or `checkScreen()`'s target check).
2. The hygiene items keep every existing test green.
3. `checkScreen()` on Welcome, log in and sign up in en and am. The smoke runs, since it's relevant: the session.
   `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: security (lead), money (MN1, MN2), quality, spec,
   design-match.

## Notes
- Size M (~2 h).
- Merge order: whichever of F71 and F72 is green first merges first; the other merges main in before its final verify.
