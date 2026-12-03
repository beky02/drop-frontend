---
id: F68
title: "Sync 0.13.36 + 0.13.37 (B26c, B16g): a lost refresh answer is retried once inside drop-backend's 30 s window; admin-create types synced (nothing for the mini-app)"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # now, before F12h (the PM, 3 Dec 2026)
depends_on: [F63]
backend: [B26c, B16g]
frames: []
touches_money: false
touches_live: false
touches_ui: false
touches_api: true
touches_security: true # the session's refresh path
owns:
  - contracts/** # through `pnpm contract:sync` only (the owner's standing approval for drop-backend's main)
  - packages/api/src/schema.d.ts # generated
  - packages/live/src/ws-types.ts # generated
  - packages/api/src/implemented.test.ts # the marks: B25c 2 and B26c 4 go
  - scripts/sync-contracts.test.mjs
  - apps/miniapp/src/lib/session.ts # the retry
  - apps/miniapp/src/lib/session.test.ts
  - packages/api/src/mocks/** # the refresh mock allows the one retry
  - e2e/auth*.spec.ts
  - docs/tasks/F68/**
---
# F68 — Sync 0.13.36 + 0.13.37: the refresh retry

**Read first:**
- drop-backend's CHANGELOG 0.13.36 (B26c with B25c: admin create's phase kinds; nothing for the mini-app) and 0.13.37
  (B16g, merged 7f66344: the lost-answer refresh retry), with their "Sync" lines;
- the contract's info → Sessions, `POST /auth/refresh` and `POST /auth/logout`;
- F63's spec and report (the kept refresh token, the Web Lock, single-flight, D5);
- BACKLOG §3's 0.13.37 row (the client rule as B16g sent it).

## Goal
The owner said "Yes, allow it" to drop-backend's 30 s retry window (3 Dec 2026). Today (F63's D5) a launch whose refresh
answer is lost signs the player out and removes the kept token. On 3G that costs a new SMS code. With 0.13.37 a lost
answer is retried once, safely.

## Scope
1. `pnpm contract:sync` to 0.13.37 (0.13.36 comes with it; the admin-create types change, which nothing in the mini-app
   reads). The marks table: B25c's 2 and B26c's 4 rows go; B21h 1 and B23f 1 stay.
2. **The retry**, exactly as the contract states it:
   - single-flight;
   - a lost answer is a timeout, a dropped connection, a gateway error without a problem body, or the API's 500
     INTERNAL;
   - on a lost answer, retry `POST /auth/refresh` **once, at once** (once back online), with the **same** old token,
     still holding the Web Lock, and keep the retry's answer;
   - a 10–15 s timeout on each refresh request (the window counts from the server's rotation);
   - abort the abandoned request and ignore its answer if it arrives late;
   - a 429 or 503 with `Retry-After` on the retry isn't a second loss: wait, then retry;
   - one retry per rotation: a second loss in a row, or any 401, means signing in again (the kept token removed, as
     today);
   - a logout with the old copy inside the window is a plain logout (204 either way).
3. **The mock** allows the one retry inside the window, so the path is testable; every other second use is still reuse
   (401).
4. Until staging runs 0.13.37 (the owner's next drop-backend push), a retry there gets 401, so it signs out as today.
   That's harmless.

Out:
- The admin app's create screen (F11, after the owner's design).

## Acceptance criteria
1. Unit tests, each seen failing first:
   - a lost answer, then the retry's 200, stays signed in with the retry's tokens;
   - a lost answer then a 401 → signed out;
   - a lost answer, then a 429 with `Retry-After`, then a 200 → signed in, with the wait respected;
   - two losses in a row → signed out;
   - a late answer from the abandoned request is ignored;
   - two tabs still send one refresh at a time.
2. The smoke on the local drop-backend (on 0.13.37): the existing F63 step passes. Add a lost-answer step if the smoke can
   drop one answer; otherwise say why in the report.
3. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: security (lead), contract-keeper, quality, spec.

## Notes
- Size S–M (~1.5 h).
