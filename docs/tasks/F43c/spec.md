---
id: F43c
title: "Connection loss, the last cases: the waiting room's 4409 Try again, sign-in while offline, the Drops page's live cards"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # the PM, 30 Nov 2026: F43's and F43b's follow-ups, while drop-backend builds B22e
depends_on: [F43, F43b, F46]
frames: ["V2Waiting", "V2Auth", "V2Home", "States"]
touches_money: false
touches_live: true
touches_ui: true # the waiting room's busy Try again; the sign-in screen's offline state (existing copy)
touches_api: false
touches_security: false
owns:
  - apps/miniapp/src/lib/use-retry-when-online.ts # new: the room's private hook moved here (F43 Q8)
  - apps/miniapp/src/features/live/room-screen.tsx # the hook's import only
  - apps/miniapp/src/features/wait/wait-screen.tsx # the 4409 Try again
  - the sign-in path that shows "We couldn't sign you in" while offline (list the files in plan.md: `lib/session*`, `features/auth/**` or `features/home/**`)
  - apps/miniapp/src/features/drops/** # a scenario's fix only
  - e2e/connection-{room,screens}.spec.ts
  - e2e/{wait-room,home}.ts # helpers only
  - docs/tasks/F43c/**
---
# F43c — Connection loss, the last cases

**Read first:** docs/tasks/F43/report.md and docs/tasks/F43b/report.md (their follow-ups), BACKLOG §4 "F43's
follow-ups" and "F43b's follow-ups", `features/live/room-screen.tsx` (`useRetryWhenOnline`), `features/wait/
wait-screen.tsx` (its 4409 branch: `if (navigator.onLine) reloadPage()`).

## Goal
Finish "we have to think every scenarios" (the owner, 30 Nov 2026): the three connection cases F43 and F43b found but
left outside their files.

## Scope
1. **The waiting room's 4409 Try again** does nothing while offline, as the room's did before F43. Move the room's
   `useRetryWhenOnline` to `lib/use-retry-when-online.ts` and use it in both: busy (the shared Button's own state, no new
   copy) until back online, then reload. The room's behaviour doesn't change (its tests stay green).
2. **Sign-in while offline:** going offline before the session has signed in shows "We couldn't sign you in" rather than
   the offline state ("You're offline" with Try again, existing copy). Show the offline state when the failure is the
   network; keep the sign-in error for the rest.
3. **The Drops page's live cards** (F43b S6): cut off → each clock freezes and dims, then resumes; offline → the banner;
   end to end like Home's.

Each in en and am where a screen shows, `checkScreen()` on new states, each test seen failing first where it guards a
fix.

Out: the stale look across the app (F43b D2/D3: a design-system call); the scenarios on drop-backend (F44); speed work;
`packages/live/src/client.ts`'s rules; `packages/core-ts`; contract syncs; `apps/admin`.

## Acceptance criteria
1. The waiting room's and the room's 4409 Try again answer while offline and reload once back online (one hook, tests on
   both).
2. Sign-in offline shows the offline state; a server refusal still shows the sign-in error (a test each).
3. The Drops page's cards pass the cut-off and offline cases.
4. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: live-clock, quality, spec, design-match, security (the
   sign-in path).

## Notes
- Size S–M (~1.5 h).
