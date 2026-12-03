---
id: F57c
title: "A join in ≤ 2 calls: You're in and the waiting room show the join's answer and the socket's you instead of re-reading"
status: verifying # todo → in_progress → planned → verifying → done | blocked | superseded
lane: B # after F57b (split from it at its plan, 3 Dec 2026)
depends_on: [F57b]
frames: []
touches_money: true # You're in's balance and the waiting room's cover from the join's answer and the you
touches_live: true # the waiting room waits for the socket's you before REST
touches_ui: false
touches_api: true
touches_security: false
owns:
  - apps/miniapp/src/features/join/joined-screen.tsx # query options and where its numbers come from
  - apps/miniapp/src/features/join/use-join.ts
  - apps/miniapp/src/features/wait/wait-screen.tsx # query options and the wait for the you
  - apps/miniapp/src/features/live/use-room-user.ts
  - apps/miniapp/src/lib/use-read-here.ts
  - e2e/api-calls*.spec.ts
  - docs/tasks/F57c/**
---
# F57c — A join in ≤ 2 calls

**Read first:** F57's spec ("The owner's stance": "A join | 7 | ≤ 2 (the POST, then the room's sub; the answer carries
the balance)"; "Decided": the join's own answer `balanceAfterSantim` and the socket's `you` stand in for re-reads),
F57's and F57b's reports, `docs/tasks/F57/api-audit.md` (the join's trace), `features/join/joined-screen.tsx` (its D2:
the balance waits for a read made after the page opened), `features/wait/wait-screen.tsx` (money M1: REST's word only
once it answered for this page).

## Goal
Split from F57b at its plan (3 Dec 2026). After F57b, a join on Detail still reads the wallet, the drop and its `/me`
on Detail, again on You're in (its "answered here" rule) and again in the waiting room (money M1): about 7 reads. The
owner's target is the `POST` and the room's `sub`. The join's 201 already says the balance after it
(`balanceAfterSantim`) and that the user is in; the socket's `you` after the room's `sub` carries the user's state.

## Scope
1. **The join's 201 stands in on Detail:** nothing re-read there after a 201 (the page moves on). The wallet's balance
   comes from `balanceAfterSantim` where it's shown; the rest is marked stale for its next reader. A refusal or an
   unknown outcome reads as today.
2. **You're in** shows "Entry paid" and "Balance now" from the join's own answer when this page load made the join
   (the mutation cache), and reads nothing; opened any other way (a reload, a link) it reads as today (its D2).
3. **The waiting room** takes the user's state from the socket's `you` when it comes within ~1 s of the room's `sub`,
   and reads REST (`/drops/{id}/me`, `/wallet`) only without one. Its money M1 rule holds: no number before the
   server's (the `you`, or REST answered for this page).
4. The call budget's join journey meets ≤ 2 after the cold start's own reads.

Out:
- Anything else in F57's stance (F57b's).

## Acceptance criteria
1. The join journey (Detail → join → You're in → waiting room) makes the `POST` and at most one other call after
   Detail has loaded; `e2e/api-calls.spec.ts` fails above it.
2. Tests, each seen failing first: You're in after its own join reads nothing and shows the join's numbers; a reload of
   You're in reads as today; the waiting room with a `you` within ~1 s reads no REST; without one it reads both.
3. The server stays right: every number on screen is the join's answer, a `you` or a read made for this page.
   money-reviewer and live-clock-reviewer confirm.
4. `pnpm verify` green; the smoke passes; no BLOCKER or MAJOR open. Reviewers: quality, spec, money, live-clock,
   contract-keeper.

## Notes
- Size S–M (~2 h).
