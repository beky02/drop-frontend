---
id: F76
title: "The socket's lifetime for 10,000 players: hold a hidden socket 5 min while a followed drop is live or about to start, keep it 60 s after the last screen leaves, check fast on return, back off fully when the server is the cause"
status: todo # todo → in_progress → planned → verifying → done | blocked | superseded
lane: A # after F75 (both touch the live flow); packages/live is in neither F75 nor F75b (the PM, 4 Dec 2026)
depends_on: [F75, F75b]
frames: []
touches_money: false
touches_live: true
touches_ui: false
touches_api: false
touches_security: false
owns:
  - docs/tasks/F76/**
  - packages/live/src/client.ts # the hide, linger, return and backoff timings
  - packages/live/src/*.test.ts
  - apps/miniapp/src/features/drops/live-slots.tsx # Home's cards copy the hide rule today
  - apps/miniapp/src/lib/live.tsx # F12i's live-client minors (after F75 merges)
  - packages/live/src/diagnostics*.ts # Q8, Q9; the lag meter and stale entries (8)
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
1. **While hidden:** keep the socket 5 min if a followed drop is LIVE or PAUSED or starts within 10 min, else 30 s, and
   **`unsub` its drops when the page hides** (drop-backend's option: no fan-out while hidden, so no bandwidth, data or
   battery spent on bids nobody sees); on return, `sub` again and the fresh snapshot covers what was missed, with no
   ticket. No app ping while hidden: the server's protocol ping (uvicorn, every 20 s, answered by the browser's network
   layer) keeps the line open and closes dead ones in 20–40 s. Don't replace the socket for silence while hidden
   (`client.ts:668`). Keep hide/show sub traffic well under 1008 (30 messages in 10 s).
2. **On return:** `sub` again and ping at once; replace the socket if no message arrives within **5 s** (drop-backend:
   staging's pongs reached 2.9 s; today 6–9 s). The existing stale state keeps the bid button off until the snapshot.
3. **After the last screen leaves:** keep the socket 60 s while visible (today 1 s), so navigation (room → result → lists →
   another room) reuses it and Home's cards don't fetch tickets right after a close.
4. **When the server caused the failure** (1013, a ticket 503, no snapshot): full jitter with a 30 s cap; Retry-After is
   still honoured.
5. Home's cards (`live-slots.tsx:143-161`) follow the same rules, not a copy of the old one.
6. **4409 in a live room stays as it is** (the owner, 5 Dec 2026: "Keep as is"): no "Reconnect here". Fewer reconnects
   under rules 1–3 already mean fewer sockets counted against the 5.
7. **F12i's live-client minors** (from `docs/tasks/F12i/report.md`):
   - L1: F71's `EVENT_WINS_MS` on the monotonic clock, with F71's C1 window follow-up;
   - L2: a resync changing status and start doesn't re-stamp a kept postpone;
   - L3/Q1: the `?livelog=1` test proves the log's `push` reaches the client;
   - contract N1: drop `postponed`'s dead `typeof startAt` guard (and `{}` must not end a kept start);
   - contract N2: C2's test pins FORFEITED too;
   - Q8: no real 20 ms sleep in `diagnostics.test.ts:76`;
   - Q9: the page log singleton honours `limit`.
   These touch `lib/live.tsx` (merge F75 in first) and `packages/live`.

8. **Tell the tab's lag apart from the path's** (drop-backend's B30a, 5 Dec 2026: the 1.0–2.9 s pongs were delayed outside
   the gateway, in the tab or on the path). In F62's log: time round trips with `performance.now()`, not `Date.now()`; log
   the tab's own lag (a 0.5 s timer-drift meter, or a long-task observer where the WebView has one) beside each slow
   pong; and log each entry to and exit from the stale state (3 s without a frame), so it's measured, not estimated.
   Off unless `?livelog=1`, lazy as F62's accessor.

## From drop-backend (answered 4 Dec 2026)
- Idle timeouts: production nginx `proxy_read_timeout`/`proxy_send_timeout` 60 s on `/v1/live`; staging (Render behind
  Cloudflare) states none. The server's protocol ping every 20 s keeps both from firing.
- Dead sockets: no pong within 20 s → the server closes it (20–40 s for a suspended app). A WebView that stays connected
  but stops reading is closed with 1013 after 256 queued messages (~50 s at 5 bid messages a second); a session check about
  every minute sends 4401 if the session ended.
- Sizing: the caps are per gateway process (20,000 sockets, 5 per user). One held socket per player instead of a new one
  per return keeps the count flat and cuts ticket churn; unsub-while-hidden removes the fan-out cost.

## Acceptance criteria
1. Unit tests on the client's fake clock for each rule (1–5), each red on today's timings.
2. An e2e on the fake live server: hide 2 min during a live drop, then return → the same socket, no new ticket; room →
   result → Home within 60 s → no new ticket.
3. No more sockets per user than today (4409); the 1008 limit (30 messages in 10 s) isn't approached by Home's cards.
4. `pnpm verify` green; the smoke (live).

## Notes
- Size M (~3 h). Reviewers: spec-verifier, quality-reviewer, live-clock-reviewer.
- F62's log (`?livelog=1`) shows the effect on staging: fewer "hidden" closes, no ticket on short returns.
