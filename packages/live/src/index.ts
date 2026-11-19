// @drop/live — F01b: the live message types, generated from contracts/ws-events.schema.json into
// ws-types.ts. F05 adds useLiveDrop (socket, snapshot, seq-gap recovery, time sync). See README.md.
import type { Pong, ServerMessage } from "./ws-types";

export type {
  Base,
  Bid,
  BidRow,
  Cancelled,
  ClientMessage,
  Closed,
  Paused,
  Phase,
  PhaseSoon,
  Pong,
  Registered,
  Resumed,
  ServerMessage,
  Snapshot,
  Started,
  You,
} from "./ws-types";

/** Every server message about a drop: all carry `dropId`, `seq` and `serverTime` (Base); `pong` doesn't. */
export type DropMessage = Exclude<ServerMessage, Pong>;
