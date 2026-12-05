// @drop/live — the live socket (TDD §6): `createLiveClient` + `LiveProvider` + `useLiveDrop(dropId)` (F05a), and the
// message types generated from contracts/ws-events.schema.json into ws-types.ts (F01b). The fake server and scripts
// are `@drop/live/testing`, the schema validator `@drop/live/validate` — never reachable from here (entry.test.ts).
// See README.md.
export {
  LIVE_TIMING,
  createLiveClient,
  type DropFacts,
  type LiveClient,
  type FollowOptions,
  type LiveClientOptions,
  type MessageValidator,
} from "./client";
export {
  createLiveLog,
  liveLogOn,
  type LiveCloseCause,
  type LiveLogEntry,
  type LiveLogReader,
} from "./diagnostics";
export type { DropEnd, DropMessage, PhaseAnnouncement } from "./drop-state";
export { LiveProvider, useLiveDrop, useLiveResync } from "./react";
// The pong offset's smoothing (TDD §6.3), for the server's clock from shared REST answers too (F83: a guest's offset).
export { createTimeSync, type TimeSync } from "./time-sync";
export type { LiveSocket, LiveSocketConstructor } from "./socket";
export type { Connection, LiveDrop, LiveMode, LivePhase, Stopped } from "./view";

export type {
  Base,
  Bid,
  BidRow,
  Cancelled,
  ClientMessage,
  Closed,
  Error as ChannelError,
  Lobby,
  LobbyFields,
  LobbyTick,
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
