---
status: synced # proposed → accepted → in-contract → synced · the rest landed in 0.13.0 (B21): paused fields, ms times, the client-ping rule; 0.13.17: WS paused carries pausedAt and remainingMs, the ping rule (B21b, drop-backend d9f4161); synced by F31 (0.13.18, 28 Nov 2026)
requested_by: F01b
contract_version: 0.1.0
---

# Live socket: `you` after each snapshot, pause time, merged bids, heartbeat, ms precision

## Why the frontend needs it
F05 builds `useLiveDrop` from `ws-events.schema.json`; five gaps make the live room (C1–C11) wrong or unstable:

1. **No `you` with the snapshot.** TDD §6.2 puts `you {bidsUsed, spent, nextFee, balance…}` in the snapshot; the
   contract's `snapshot` has none and nothing promises a `you` after `sub`. After a gap, a reconnect or a fresh
   join, the bid button can show a stale next fee or "You're leading".
2. **No pause time.** `paused` and a `PAUSED` snapshot carry no `pausedAt`; a client that connects during a pause
   can't show the frozen clock (`deadlineAt − now` keeps falling).
3. **Merged bid events.** TDD §6.2 lets the gateway coalesce `bid` events (≤ 5/s) under load, while the schema
   says "seq jumps by more than 1 → sub again": a resubscribe storm exactly when the server is busiest.
4. **Stale vs ping.** The client pings every 5 s, the button goes stale after 3 s without a message or pong
   (TDD §9), and the server sends no heartbeat: a quiet drop flaps to C10 between pongs.
5. **Precision.** `serverTime` and `deadlineAt` are `date-time` with no guaranteed milliseconds; the clock target
   is ±150 ms (TDD §6.3).

## Proposed change
`ws-events.schema.json` (additive):

```json
"snapshot": { "properties": {
  "pausedAt": { "type": ["string", "null"], "format": "date-time", "description": "Set while PAUSED" }
} },
"paused": { "properties": {
  "pausedAt": { "$ref": "#/$defs/isoTime" },
  "remainingMs": { "type": "integer", "minimum": 0 }
} },
"bid": { "properties": {
  "fromSeq": { "type": "integer", "description": "First seq this event covers when merged; absent = one bid" }
} },
"heartbeat": {
  "allOf": [{ "$ref": "#/$defs/base" }],
  "type": "object",
  "required": ["type"],
  "properties": { "type": { "const": "heartbeat" } },
  "description": "Every 2 s on a drop channel with no other message"
}
```

and in the root description: "After every `snapshot` on an authenticated socket the server sends `you`. Times are
RFC 3339 UTC with milliseconds. A `bid` with `fromSeq` covers `fromSeq..seq`: not a gap." Add `heartbeat` to
`ServerMessage`. (Alternative to the heartbeat: document a ping interval ≤ 2 s.)

## Golden cases
None (`clock_cases.csv` unchanged; pause maths uses the existing `pausedTotalMs`).

## Clients affected
Mini-app (F05 `useLiveDrop`, F06 live room, F07 waiting room); admin live monitor (F11).

## Until it lands
F05: after a snapshot, refetch `GET /drops/{dropId}/me` and `GET /wallet` for the user's state and show the bid
button `sending`-locked until they answer; while PAUSED show "Paused" without a countdown; treat a seq jump as a
gap (accepting resubscribes under load); ping every 2 s so the 3 s stale rule holds.
