---
id: F55
title: "Live room and Help clean-up: a 4409 on a dropped socket is ignored, the room's \"over\" off the shared ticker, Help quotes fresh receipts"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # the PM, 1 Dec 2026 (today's plan: after F12g)
depends_on: [F12g]
frames: ["V2Live", "V2Help"]
touches_money: true # Help's receipts
touches_live: true
touches_ui: false
touches_api: false
touches_security: false
owns:
  - packages/live/src/client.test.ts # the 4409-on-a-replaced-socket test only (client.ts unchanged unless it fails)
  - apps/miniapp/src/features/live/** # F12g L1, F43 L1's reverse
  - packages/ui/src/hooks/use-now.ts # F12g L1: `useNowSelect`, the shared ticker's selector form (the lead, at the plan)
  - packages/ui/src/hooks/use-now.test.tsx
  - packages/ui/src/index.ts # its export line only
  - apps/miniapp/src/features/help/** # F51 L3
  - apps/miniapp/src/features/wallet/wallet-screen.tsx # F52 M1: the header comment only
  - e2e/connection-room.spec.ts # a test fix only
  - docs/tasks/F55/**
---
# F55 — Live room and Help clean-up

**Read first:** BACKLOG §4 "F12g's follow-ups", "F51's follow-ups", "F52's follow-ups", "F49's follow-ups" (the 4409
note); `packages/live/src/client.ts` `onclose` (`if (gen !== generation) return`); `features/live/room-screen.tsx`
(`useRoomClock`, `EndWatch`); `features/help/use-report-drop.ts`.

## Goal
Small, real fixes and missing tests the last reviews named, in files no other open task touches (lane B's F54 owns the
smoke, the mocks and the drop, drops, join, wait, my-drops and notifications features).

## Scope
1. **A 4409 on a socket the client already dropped is ignored** (drop-backend's one client rule, 30 Nov): a test that a
   4409 arriving on the replaced socket after a replace leaves the client connected and not `replaced`. Today's code
   should already pass (`gen !== generation`): prove the test red by removing that guard.
2. **The room's "over" (F12g L1, F43 L1's reverse):** decided in the render off the shared ticker, so a reconnect to a
   deadline that has already passed never commits a render without "ended" first (and never one with "ended" before
   the server's word: F43's rule stays). A test for each direction, red first.
3. **Help quotes fresh receipts (F51 L3):** the report waits for a `/me` (`GET /drops/{id}/me`) fetched after Help
   mounted (`isFetchedAfterMount`; the report's hook mounts with Help, and no bid is made while Help is open) before
   quoting `bidIds`, so it can't miss the newest receipt while a cached read refetches. A test, red first.
4. **The wallet's header comment (F52 M1):** it describes top-up controls the screen doesn't draw; one line.

Out: the mocks' fidelity rows (they wait for F54: lane B owns the mocks); Detail's and a card's held-phase test (F12g L2:
F54 owns those features); the smoke's QB rows (F54 owns the smoke); speed work; copy.

## Acceptance criteria
1. Each fix or test seen failing first.
2. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: live-clock, money (Help), quality, spec.

## Notes
- Size S–M (~1–1.5 h).
