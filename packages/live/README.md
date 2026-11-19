# @drop/live

`useLiveDrop(dropId)`: the live WebSocket (ticket, `sub`, snapshot, `seq` gap recovery, reconnect, stale detection) and time sync from `pong` (TDD §6). For F05: `seq` on a non-bid message is the drop's last bid sequence at send time — it does not advance — so only `bid` events are deduplicated by `seq`; the others are applied when `seq ≥` the last one seen (F01b report, Follow-ups). Types in `src/ws-types.ts`, generated from `contracts/ws-events.schema.json`.

Message types (`ServerMessage`, `ClientMessage`, `Snapshot`, `You`, `Bid`, `BidRow`…) are exported from
`src/index.ts`; `src/ws-types.test.ts` checks one sample of every message against the schema.

**Built in:** F01b (generated types), F05 (behaviour).

**Rules:** Never imported by `packages/practice`. `ws-types.ts` is generated — never edit it.
