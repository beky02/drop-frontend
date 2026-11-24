// Generated from contracts/ws-events.schema.json (contract VERSION 0.11.0) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

/**
 * wss://<api>/v1/live?ticket=<one-time ticket>: take the url from POST /live/ticket, one ticket per connection. Client sends ClientMessage; server sends ServerMessage. Every server message carries serverTime (the server's estimate of the database clock, which decides every deadline); all but pong carry dropId, and all but pong and error carry seq (the drop's last bid sequence at send time). Delivery is at least once, and around an engine handover not strictly in order. Dedupe only bid messages on seq (skip a bid whose seq you already applied). A bid message may stand for several bids (fromSeq to seq, coalesced: about 5 bid messages per second per drop at most, a server setting). There is a gap when a bid's fromSeq (its seq when it has no fromSeq) is more than 1 above the last bid seq you applied, or a lifecycle message's seq is ahead of it: send sub again for a fresh snapshot. A you or registered ahead of it is not a gap (a you can arrive up to about 200 ms before the bid message it follows). Never dedupe other messages on seq: a lifecycle message (started, phase.soon, paused, resumed, closed, cancelled, postponed) carries the seq of the last bid before it, the same seq as that bid; apply every one, and send sub again whenever one disagrees with what you hold (the snapshot always wins). The server may also send a snapshot you didn't ask for (it lost its event feed): replace what you hold for that drop with it, as after a sub. registered and you have their own rules below. Close codes: 4401 = no valid ticket, or the session ended or the account stopped being active (checked at connect and about every minute): get a new ticket (if POST /live/ticket answers 401 or 403, sign in again); 4409 = the same user has more than 5 connections on one server and this one, their oldest, was closed: don't reconnect automatically; 1008 = too many messages (more than 30 in 10 s by default), or more than 5 NOT_FOUND answers on one connection; 1009 = a message over 4096 bytes: a client bug, don't resend it; 1012 = the server is restarting; 1013 = try again later (the server lost its event feed, is full, couldn't reach its database or Redis, or this client read too slowly). After 1008, 1012, 1013 or any other close (1000, 1006 on a network drop, 1011), reconnect with backoff and a new ticket. Bids are NOT sent over the socket; use POST /drops/{id}/bids.
 */
export type DROPLiveWebSocketMessages = ClientMessage | ServerMessage;
export type ClientMessage =
  | {
      type: "sub";
      dropId: Uuid;
    }
  | {
      type: "unsub";
      dropId: Uuid;
    }
  | {
      type: "ping";
      /**
       * client Date.now() ms
       */
      t0: number;
    };
export type Uuid = string;
export type ServerMessage =
  | Snapshot
  | Registered
  | Started
  | Bid
  | PhaseSoon
  | Paused
  | Resumed
  | Closed
  | Cancelled
  | Postponed
  | You
  | Pong
  | Error;
/**
 * The drop as the server holds it, in answer to sub, or unasked after the server lost its event feed: replace your state for this drop. The clock fields depend on status. SCHEDULED, POSTPONED, CANCELLED: deadlineAt, phaseIndex, resetS and nextPhaseAt are null (no running clock). LIVE: as read, at most about a second before serverTime (a snapshot is shared for up to a second): compute the phase from phases, startedAt and pausedTotalMs if you need it to the millisecond. PAUSED: frozen at pausedAt (time left = deadlineAt - pausedAt; time to the next phase = nextPhaseAt - pausedAt) until resumed. AWARDED, NO_WINNER: frozen at the close (deadlineAt = the close time), nextPhaseAt null; GET /drops/{id}/result has the rest. A drop whose prize was later delivered or forfeited still shows AWARDED. A signed-in user registered in the drop gets a you right after the snapshot, with the same seq; isRegistered false = spectator: no you.
 */
export type Snapshot = Base & {
  type: "snapshot";
  status: "SCHEDULED" | "POSTPONED" | "LIVE" | "PAUSED" | "CLOSED" | "AWARDED" | "NO_WINNER" | "CANCELLED";
  startAt: IsoTime;
  startedAt?: string | null;
  pausedTotalMs?: number;
  /**
   * Set only while PAUSED: when the pause began
   */
  pausedAt?: string | null;
  deadlineAt: string | null;
  phaseIndex: number | null;
  resetS: number | null;
  nextPhaseAt: string | null;
  phases: Phase[];
  ladderSantim: number[];
  entryFeeSantim: number;
  maxSpendSantim: number;
  bidCount: number;
  registeredCount: number;
  /**
   * The last bidder; null before the first bid and on a CANCELLED drop
   */
  leaderHandle: string | null;
  /**
   * Only if the leader opted in
   */
  leaderPhoneMask?: string | null;
  /**
   * The last 20 bids, oldest first. Masks follow each bidder's current choice (within about a second): one who opted out shows null on every bid.
   *
   * @maxItems 20
   */
  recentBids: BidRow[];
  /**
   * false = spectator: hide the bid bar, show 'Watch live'
   */
  isRegistered: boolean;
};
export type IsoTime = string;
/**
 * Before the start, after joins and leaves: about one per second per drop at most, with the count read when it is sent. seq is the drop's bid sequence (0 until the first bid), so do NOT dedupe registered events on seq: every one carries a fresh count. registeredCount may still lag by a join or two; show the latest one received and trust the snapshot (and GET /drops/{id}) for the exact number.
 */
export type Registered = Base & {
  type: "registered";
  registeredCount: number;
};
export type Started = Base & {
  type: "started";
  startedAt: IsoTime;
  deadlineAt: IsoTime;
  resetS: number;
};
/**
 * An accepted bid. When bids come faster than about 5 per second, one message stands for several: fromSeq is the first bid it covers and seq (= bid.seq) the last; bid, deadlineAt, leaderHandle, bidCount, phaseIndex and resetS are those of the last one; recentBids holds the last 5 it covers, oldest first, ending with bid. Apply it as if each bid from fromSeq to seq had arrived (see the gap rule at the top). It can overlap what you already have (fromSeq at or below your last seq, e.g. right after a snapshot): add to your feed only the rows whose seq is above your last seq. Without fromSeq the message is one bid.
 */
export type Bid = Base & {
  type: "bid";
  bid: BidRow;
  /**
   * Only on a message that stands for several bids: the first one it covers
   */
  fromSeq?: number;
  /**
   * Only with fromSeq: the last bids covered, oldest first; the last one is bid
   *
   * @minItems 2
   * @maxItems 5
   */
  recentBids?: BidRow[];
  deadlineAt: IsoTime;
  leaderHandle: string;
  bidCount: number;
  phaseIndex: number;
  resetS: number;
};
/**
 * Sent 60 s before a phase boundary (once per boundary; again if a pause moved it). at = when the phase starts, assuming no further pause; newResetS = the reset from then on. A phase change never shortens a running clock.
 */
export type PhaseSoon = Base & {
  type: "phase.soon";
  nextPhaseIndex: number;
  at: IsoTime;
  newResetS: number;
};
/**
 * Two admins paused the drop: bids are refused (NOT_LIVE) and the clock, the phases and the safety stop stand still until resumed. reason is the admin's public reason.
 */
export type Paused = Base & {
  type: "paused";
  reason: string;
};
/**
 * LIVE again. deadlineAt = now + the longer of the time left at the pause and the current reset, capped at the safety stop. pausedTotalMs = all paused time so far: phases and the safety stop count live time only (elapsed = now - startedAt - pausedTotalMs).
 */
export type Resumed = Base & {
  type: "resumed";
  deadlineAt: IsoTime;
  pausedTotalMs: number;
};
export type Closed = Base & {
  type: "closed";
  closedAt: IsoTime;
  /**
   * null = NO_WINNER (D4)
   */
  winnerHandle: string | null;
  totalBids: number;
  /**
   * The head of the drop's hash chain: the last bid's hash, or the genesis hash when there were no bids
   */
  finalHash: string;
};
/**
 * Two admins cancelled the drop: every entry fee and bid fee paid in it is back in its owner's balance and used free tokens are given back. reason is the admin's public reason. Refetch GET /drops/{id}/me and the wallet.
 */
export type Cancelled = Base & {
  type: "cancelled";
  reason: string;
};
/**
 * The funding gate (30 min before the start) found too few registrations: the drop won't start. Every entry fee is back in its owner's balance and joining is closed; a new date is a new drop. Refetch GET /drops/{id}/me and the wallet.
 */
export type Postponed = Base & {
  type: "postponed";
};
/**
 * Private: sent only to the signed-in user it belongs to, for a drop they are registered in: right after each snapshot (with its seq), after each of their bids and after they are outbid. seq is the bid sequence this state follows (the same seq as that bid event), so never dedupe a you against public events; apply a you only if its seq is not older than the last you applied (two bids committing close together can send them out of order). A you can arrive before the bid message it follows (bid messages may wait up to 200 ms to be coalesced). The outbid user's you is best effort: also derive "not leading" from bid.leaderHandle. After joining while watching, send sub again to get yours. spentSantim = entry fee + bid fees paid from the balance (token bids cost nothing); freeTokens = usable tokens.
 */
export type You = Base & {
  type: "you";
  isRegistered: boolean;
  entryPaidSantim: number;
  bidsUsed: number;
  spentSantim: number;
  nextBidNumber: number | null;
  nextFeeSantim: number | null;
  balanceSantim: number;
  freeTokens: number;
  isLeader: boolean;
  todaySpentSantim: number;
  dailyLimitSantim: number;
  monthSpentSantim: number;
  monthlyLimitSantim: number;
  breakUntil: string | null;
};

export interface Base {
  dropId: Uuid;
  seq: number;
  serverTime: IsoTime;
}
export interface Phase {
  fromS: number;
  resetS: number;
}
export interface BidRow {
  seq: number;
  handle: string;
  /**
   * Only if the bidder opted in; null = show 'Verified telebirr user · number hidden'
   */
  phoneMask?: string | null;
  at: IsoTime;
}
export interface Pong {
  type: "pong";
  t0: number;
  serverTime: IsoTime;
}
/**
 * A sub that can't be served. These codes are this channel's own (not the REST ErrorCode). NOT_FOUND: no such drop (or not published); don't retry (after 5 on one connection, the next unknown drop closes it with 1008). TOO_MANY_SUBSCRIPTIONS: this connection already follows the most drops allowed (10 by default); unsub one first. Other trouble closes the connection (close codes at the top).
 */
export interface Error {
  type: "error";
  code: "NOT_FOUND" | "TOO_MANY_SUBSCRIPTIONS";
  dropId: Uuid;
  serverTime: IsoTime;
}
