---
id: F76
title: "The socket's lifetime for 10,000 players: hold a hidden socket 5 min while a followed drop is live or about to start, keep it 60 s after the last screen leaves, check fast on return, back off fully when the server is the cause"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F75 (both touch the live flow); packages/live is in neither F75 nor F75b (the PM, 4 Dec 2026)
depends_on: [F75, F75b]
frames: []
touches_money: false
touches_live: true
touches_ui: false # unless the owner picks "Reconnect here" copy for 4409 (then true, with its frame or copy)
touches_api: false
touches_security: false
owns:
  - docs/tasks/F76/**
  - packages/live/src/client.ts # the hide, linger, return and backoff timings
  - packages/live/src/*.test.ts
  - apps/miniapp/src/features/drops/live-slots.tsx # Home's cards copy the hide rule today
  - apps/miniapp/src/features/live/room-screen.tsx # 4409's Try again, only if the owner picks copy
---
# F76 — The socket's lifetime for 10,000 players

**Read first:** `docs/tasks/F75/architecture-review.md` §1 (the lifecycle today, with file:line) and §4.4; the staging
evidence `docs/tasks/F75/staging-run-2026-12-04.txt` (5 sockets for one drop, one after another, from 30 s hides);
`docs/tdd.md` §6 (the live client); the contract's 1013, 4409 and 1008 rules in `contracts/ws-events.schema.json`.

## Goal
Today a socket closes 30 s after the page is hidden, and 1 s after the last screen following the drop leaves. On phones
that lock after about 30 s, players resting in a waiting room or a quiet 300 s stretch lose the socket. They come back
at the moment that matters (a "live now" push, the final call) and all reconnect together: a ticket, connect and snapshot
each, with the bid button off for 1–2 s on 3G. At 10,000 players that's a reconnect storm the server hasn't been measured
against. Holding a socket costs the server what a visible viewer costs (designed for 20,000 a drop).

## Scope (the review's policy; tune the numbers in the plan with reasons)
1. **While hidden:** keep the socket 5 min if a followed drop is LIVE or PAUSED or starts within 10 min, else 30 s. Ping
   every 15 s while hidden; don't replace it for silence while hidden (nothing reconnects while hidden, `client.ts:668`).
2. **On return:** ping at once, and replace the socket if no message arrives within 2 s (today 6–9 s). The existing
   stale state keeps the bid button off until then.
3. **After the last screen leaves:** keep the socket 60 s while visible (today 1 s), so navigation (room → result → lists →
   another room) reuses it and Home's cards don't fetch tickets right after a close.
4. **When the server caused the failure** (1013, a ticket 503, no snapshot): full jitter with a 30 s cap; Retry-After is
   still honoured.
5. Home's cards (`live-slots.tsx:143-161`) follow the same rules, not a copy of the old one.
6. **4409 in a live room:** today the room stops and Try again reloads from cold (`room-screen.tsx:766-772`). The review
   suggests "Reconnect here" (a new client; the contract only forbids reconnecting automatically). **The owner's call**
   (copy); without it, leave 4409 as it is.

## Needs from drop-backend (the PM asks)
- The ingress idle timeout (nginx's default is 60 s; a hidden socket pinged every 15 s stays under it).
- How dead sockets get cleaned up (a ping from the server?), and how 1013 treats a frozen WebView's socket.
- Whether holding hidden sockets 5 min changes their 20,000-a-drop sizing.

## Acceptance criteria
1. Unit tests on the client's fake clock for each rule (1–5), each red on today's timings.
2. An e2e on the fake live server: hide 2 min during a live drop, then return → the same socket, no new ticket; room →
   result → Home within 60 s → no new ticket.
3. No more sockets per user than today (4409); the 1008 limit (30 messages in 10 s) isn't approached by Home's cards.
4. `pnpm verify` green; the smoke (live).

## Notes
- Size M (~3 h). Reviewers: spec-verifier, quality-reviewer, live-clock-reviewer.
- F62's log (`?livelog=1`) shows the effect on staging: fewer "hidden" closes, no ticket on short returns.
