---
id: F43
title: "Every connection-loss scenario, end to end: what each live screen shows while cut off and how it catches up"
status: planned # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # the PM, 30 Nov 2026 (the owner: "we have to think every scenarios")
depends_on: [F12f]
frames: ["V2Live", "V2Waiting", "V2Detail", "V2Home", "States"]
touches_money: true # a bid in flight when the network drops: one key, never charged twice
touches_live: true
touches_ui: true # the room's offline Retry feedback; any state a scenario finds missing
touches_api: false
touches_security: false
owns:
  - e2e/connection*.spec.ts # new: one spec per screen or one file with a describe per screen (the plan picks)
  - e2e/{live,live-room,wait-room,detail,my-drops}.ts # helpers only (the lead's fix: live-socket.ts and home.ts don't exist)
  - e2e/fake-live-server.test.ts
  - e2e/fake-live-server.ts # new controls the scenarios need (drop, offline, 4409, scripted events during an outage)
  - packages/live/src/testing/** # the fake server's controls, if the e2e server needs them there
  - apps/miniapp/src/features/live/room-screen.tsx # RoomOffline's Retry, and a scenario's fix only
  - apps/miniapp/src/features/{wait,drop,drops,join,my-drops}/** # a scenario's fix only, listed in plan.md
  - docs/tasks/F43/**
---
# F43 — Every connection-loss scenario, end to end

**Read first:** `packages/live/src/client.ts` (LIVE_TIMING: stale 3 s, replace 6 s, backoff 0.5 → 8 s, hidden close
30 s), `packages/live/src/drop-state.ts` (seq, gaps, `foldAhead`), `apps/miniapp/src/lib/live.tsx` (refetch after a
snapshot), `features/live/{room-screen,room-access,room-state,use-bid,bid-answer,use-outbid-away}.ts*`,
`features/wait/wait-screen.tsx`, `features/drop/drop-detail.tsx`, `features/drops/live-clock.tsx`,
`e2e/live-socket.spec.ts` and `e2e/live-room.spec.ts` (what's already proven); TDD §6 and §9; CLAUDE.md rule 2.

## Goal
The owner (30 Nov 2026), after the PM's walk-through of connection loss: "we have to think every scenarios". Each
scenario below gets an end-to-end test on the fake live server, so a lost connection never shows a wrong state on any
screen and every screen catches up from the server's fresh answer. Today the live client has 72 unit tests and two e2e
tests (a dropped socket goes stale, then live; leading → outbid → reconnecting → live); the rest is proven only in code.

## Scope — the scenarios (each in en and am where a screen shows, with `checkScreen()` on new states)
**Live room**
1. The socket drops with the room shown: within 3 s the "Reconnecting… your bids are safe" banner, the clock frozen and
   dimmed, the Bid button off; bids, a leader change and a phase change made during the outage all show from the fresh
   snapshot (more than 20 bids: the newest rows, the full log through REST).
2. The device goes offline, then online: the same, and the reconnect starts at once on `online` (no backoff wait).
3. Offline before the first snapshot: the offline screen; its Retry gives feedback while still offline (today it does
   nothing: **the fix**); online → the room opens by itself.
4. The drop ends during the outage (closed, cancelled): the clock reaching 0:00 while cut off shows "off", never
   "ended"; on reconnect, the result page. Paused or resumed during the outage: the paused banner, or running again.
5. A bid in flight when the network drops: one resend with the same key within 15 s; a 201 after the resend shows
   placed; no answer at all → "We couldn't confirm your bid"; exactly one key per tap (the request log), never a second
   charge.
6. Hidden over 30 s (telebirr): the socket closes; back → a new ticket and `sub`; "You were outbid while away" only if
   the user led when it hid and doesn't now. Hidden under 30 s: the socket stays.
7. The server closes with 4409 (too many connections): the replaced screen, no reconnect by itself, Try again reloads.
8. The session expires during a reconnect: the ticket waits for the refresh, then connects; a session that ends → the
   room's sign-in state.

**Other live screens**
9. Waiting room: the start time passes while cut off → the room once the status is LIVE; a start moved during the
   outage → the moved banner and the new time.
10. Detail: the lobby goes stale → the clock dims; a start, pause or end during the outage → a fresh read on reconnect.
11. Home and Drops cards: each live clock freezes and dims, then resumes; the offline banner.
12. You're in: the drop starts during the outage → the room (or the waiting room) on reconnect.

Each scenario that finds a real bug gets its fix in the owning screen, proven red then green, listed in `plan.md`.

Out (do not build here):
- An alert on every screen when the user is outbid elsewhere in the app: the owner said no ("Bell and room only",
  30 Nov 2026). The bell (focus and every 60 s) and the room's "outbid while away" toast stay as they are.
- The same scenarios on drop-backend: after B27c (a dev gateway over wss), a follow-up adds them to the real-backend
  smoke.
- Speed work (deferred by the owner); `packages/live/src/client.ts`'s timings and rules unless a scenario proves a bug
  (then the PM's word first); `packages/core-ts`; contract syncs; `apps/admin`.

## Acceptance criteria
1. One e2e test per scenario 1–12, each seen failing first where it guards a fix, and the rest proven to fail when the
   rule it pins is broken (a note per test in `report.md`).
2. The room's offline Retry gives visible feedback while offline (no new copy unless approved: reuse the existing
   busy state or `states` lines).
3. No screen shows "You're leading", "ended" or a running clock without the server's word in any scenario.
4. `pnpm verify` green; no BLOCKER or MAJOR open. Reviewers: live-clock, money (scenario 5), quality, spec,
   design-match for any state that changed.

## Notes
- Size M (~2.5–3 h, mostly tests). Split past ~4 h (the owner's speed-up rule): screens 9–12 can go to an F43b.
- **Split at the plan (30 Nov 2026):** the lead sized 1–12 at ~5–6 h. F43 keeps scenarios 1–8 and the Retry fix (RoomOffline and, from BACKLOG F05g A3, RoomReplaced); scenarios 9–12 are [F43b](../F43b/spec.md).
