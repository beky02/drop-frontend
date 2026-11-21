---
id: F05
title: "packages/live"
status: in_progress # todo → in_progress → planned → verifying → done | blocked
depends_on: [F02]
frames: []
touches_money: false # true → money-reviewer
touches_live: true # true → live-clock-reviewer
touches_ui: false # true → design-match + a11y-i18n
touches_api: true # true → contract-keeper
touches_security: true # true → security-reviewer
---
# F05 — packages/live

**Design frames:** —  
**Depends on:** F02  
**Read first:** CLAUDE.md, docs/design/design-spec.md, docs/tdd.md §0/§6/§9, contracts/

## Scope
- `useLiveDrop(dropId)` → `{ status, snapshot, you, connection: 'connecting'|'live'|'stale'|'offline', serverOffsetMs, phase, remainingMs }`.
- Ticket via `POST /live/ticket`; WS connect; `sub`; apply events in `seq` order; on gap → resubscribe for a fresh snapshot; dedupe; reconnect with backoff 0.5 → 8 s; `stale` if no message/pong for 3 s.
- Time sync: ping every 5 s; offset from the lowest-RTT of the last 5 pongs (TDD §6.3).
- Types from `ws-types.ts` (generated); runtime validation in dev with ajv against the schema.
- Fake WS server for tests/dev (`e2e/fake-live-server.ts`) emitting scripted sequences (incl. a seq gap and a disconnect).

## Acceptance criteria
1. Scripted sequence with a gap triggers exactly one resubscribe and ends in the correct state.
2. Offset estimate within ±50 ms under simulated 200 ms ± 80 ms RTT.
3. Disconnect → `stale` within 3 s, `live` again after reconnect with a fresh snapshot.

## Notes
- Split at the plan gate (21 Nov 2026) into [F05a](../F05a/spec.md) (the live client, AC 1–3 in Vitest) and
  [F05b](../F05b/spec.md) (the real fake WS server and the mini-app wiring). F05 is done when both are.
- Ping every 2 s, not 5 s (contract request 005's stopgap, plan gate C1): without a server heartbeat the 3 s stale
  rule would flap in a quiet drop.
