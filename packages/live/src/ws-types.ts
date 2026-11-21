// Generated from contracts/ws-events.schema.json (contract VERSION 0.5.0) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

/**
 * wss://<api>/v1/live?ticket=<one-time ticket>. Client sends ClientMessage; server sends ServerMessage. Every server message carries dropId (except pong), seq (the drop's last bid sequence at send time) and serverTime. Delivery is at least once, and around an engine handover not strictly in order. Dedupe only bid messages on seq (skip a bid whose seq you already applied), and request a fresh snapshot (send sub again) when a bid's seq jumps by more than 1 or another message's seq is ahead of the last bid you applied. Never dedupe other messages on seq: a lifecycle message (started, phase.soon, paused, resumed, closed, cancelled, postponed) carries the seq of the last bid before it, the same seq as that bid; apply every one, and send sub again whenever one disagrees with what you hold (the snapshot always wins). registered and you have their own rules below. Bids are NOT sent over the socket; use POST /drops/{id}/bids.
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
  Snapshot | Registered | Started | Bid | PhaseSoon | Paused | Resumed | Closed | Cancelled | Postponed | You | Pong;
export type Snapshot = Base & {
  type: "snapshot";
  status: "SCHEDULED" | "POSTPONED" | "LIVE" | "PAUSED" | "CLOSED" | "AWARDED" | "NO_WINNER" | "CANCELLED";
  startAt: IsoTime;
  startedAt?: string | null;
  pausedTotalMs?: number;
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
  leaderHandle: string | null;
  leaderPhoneMask?: string | null;
  /**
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
 * Before the start. seq is the drop's bid sequence (0 until the first bid), so do NOT dedupe registered events on seq: every one carries a fresh count. registeredCount may lag or arrive out of order when joins commit at the same moment; show the latest one received and trust the snapshot (and GET /drops/{id}) for the exact number.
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
export type Bid = Base & {
  type: "bid";
  bid: BidRow;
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
 * Private: sent only on the user's own channel. seq is the bid sequence this state follows (the same seq as that bid event), so never dedupe a you against public events; apply a you only if its seq is not older than the last you applied (two bids committing close together can send them out of order). The outbid user's you is best effort: also derive "not leading" from bid.leaderHandle. spentSantim = entry fee + bid fees paid from the balance (token bids cost nothing); freeTokens = usable tokens.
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
