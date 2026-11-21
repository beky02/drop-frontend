---
id: F05a
title: "Split from F05: live client — ticket, socket, seq, time sync, useLiveDrop"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F02]
frames: []
touches_money: false # true → money-reviewer
touches_live: true # true → live-clock-reviewer (socket, seq, stale, reconnect, time sync, phase flip)
touches_ui: false # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper (POST /live/ticket, ws-events.schema.json)
touches_security: true # true → security-reviewer (ticket URL, new runtime deps)
---
# F05a — live client

**Design frames:** —  
**Depends on:** F02  
**Read first:** CLAUDE.md, docs/tasks/F05/spec.md and plan.md, docs/tdd.md §6/§9, contracts/ws-events.schema.json,
contracts/openapi.yaml `POST /live/ticket`, docs/contract-requests/005-live-protocol-gaps.md, packages/core-ts/README.md

## Goal
`useLiveDrop(dropId)` in `packages/live`: everything the live room and waiting room need from the socket — the
server's snapshot kept current by events in `seq` order, the user's private `you`, an honest connection state and the
server-clock offset — proven against an in-memory fake server with scripted sequences and fake timers.

## Scope
- `createLiveClient({ api, … })`, `LiveProvider`, `useLiveDrop(dropId)` → `{ status, snapshot, you, connection,
  serverOffsetMs, phase, phaseSoon, pause, end, remainingMs(clientNowMs) }` (F05 plan, Design).
- Ticket via `POST /live/ticket` per attempt; one socket; `sub`/`unsub` per drop; events in `seq` order, duplicates
  dropped, a gap → one resubscribe; `stale` after 3 s without a message, socket replaced after 6 s; reconnect with
  backoff 0.5 → 8 s; ping every 2 s (005 stopgap), offset from the lowest-RTT of the last 5 pongs.
- `@drop/live/validate`: ajv against the contract schema (tests now, dev in F05b).
- `@drop/live/testing`: in-memory fake server and the scripted sequences (`gap`, `duplicate`, `disconnect`, `silent`).

Out (do not build here): the real `ws` fake server, mini-app wiring and Playwright (F05b); any UI (F06).

## Acceptance criteria
Each criterion is proven by a named test, a command's output or a screenshot in `report.md`.
1. (F05 #1) A scripted sequence with a gap triggers exactly one resubscribe and ends in the correct state;
   duplicates are dropped.
2. (F05 #2) The offset estimate stays within ±50 ms under simulated 200 ms ± 80 ms RTT.
3. (F05 #3) Disconnect → `stale` within 3 s, `live` again after reconnect with a fresh snapshot (closed and silent
   sockets); backoff 0.5 → 8 s with a new ticket per attempt.
4. Every scripted message passes the contract schema through the validator; a message it rejects is dropped and
   logged.
5. `useLiveDrop` shares one socket, re-renders on messages and connection changes only, and the main entry carries
   no ajv, schema or testing code.

## Notes
Split from F05 at its plan gate (21 Nov 2026); decisions and assumptions in docs/tasks/F05/plan.md.
