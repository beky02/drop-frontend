# @drop/live

`useLiveDrop(dropId)`: the live WebSocket (ticket, `sub`, events in `seq` order, gap recovery, reconnect, stale detection) and time sync from `pong` (TDD §6). Types in `src/ws-types.ts`, generated from `contracts/ws-events.schema.json`.

**Built in:** F01b (generated types), F05 (behaviour).

**Rules:** Never imported by `packages/practice`. `ws-types.ts` is generated — never edit it.
