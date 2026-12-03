---
id: F67
title: "Tests that don't flake under load: fake timers for the sign-in waits, the acceptance sim without a 150 s real-time wait"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F65 (the PM, 3 Dec 2026)
depends_on: [F65] # the lane's order only
frames: []
touches_money: false
touches_live: false
touches_ui: false
touches_api: false
touches_security: false
owns:
  - apps/miniapp/src/features/auth/{login-screen,code-screen}.test.tsx
  - e2e/acceptance*.spec.ts
  - e2e/claim*.spec.ts # only the waits that flake
  - apps/miniapp/src/lib/live-demo/** # only if the sim needs a faster clock for tests
  - docs/tasks/F67/**
---
# F67 — Tests that don't flake under load

**Read first:** the release-readiness review (3 Dec 2026, gap 7); the flake notes in F54's report (around line 99), F59's
(113, 121) and F57b's (31–32); the `flake-triager` agent's classes; F20d (fake timers).

## Goal
The final verify keeps failing on the same tests whenever two lanes share the Mac or it runs on battery:
- `login-screen.test.tsx`'s long-wait cases time out;
- the acceptance journey's demo sim doesn't reach its last phase within 150 s (`acceptance-drop` en and am);
- some claim screens time out.

They pass alone, so each failure costs a second or third verify (F57b needed three). They're weak tests: real-time
waits that a slow machine can't meet.

## Scope
1. The sign-in tests' long waits (the minutes lines, the resend countdown) on fake timers: no real seconds.
2. The acceptance journey drives the sim's clock (or a test-only fast phase table) instead of waiting up to 150 s of real
   time. It still walks every phase and the end.
3. The claim screens' flaky waits: wait on the state, not on time.
4. Run `flake-triager` before and after: before to confirm each is a WEAK TEST, after to show 10/10 alone and under
   `--workers=4` contention.

Out:
- App behaviour, unless the triage finds an APP RACE: then that becomes its own task.

## Acceptance criteria
1. The named tests pass 10/10 alone and 10/10 with `--workers=4`.
2. Each change keeps what the test proves (the same assertions).
3. `pnpm verify` green twice in a row on a busy Mac (one lane running).

## Notes
- Size S–M (~1.5 h).
