// Generated from contracts/ws-events.schema.json (contract VERSION 0.4.0) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

/**
 * wss://<api>/v1/live?ticket=<one-time ticket>. Client sends ClientMessage; server sends ServerMessage. Every server message carries dropId (except pong), seq (the drop's last bid sequence at send time) and serverTime. Clients dedupe on seq and request a fresh snapshot (send sub again) when seq jumps by more than 1. Bids are NOT sent over the socket; use POST /drops/{id}/bids.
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
  Snapshot | Registered | Started | Bid | PhaseSoon | Paused | Resumed | Closed | Cancelled | You | Pong;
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
export type PhaseSoon = Base & {
  type: "phase.soon";
  nextPhaseIndex: number;
  at: IsoTime;
  newResetS: number;
};
export type Paused = Base & {
  type: "paused";
  reason: string;
};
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
  finalHash: string;
};
export type Cancelled = Base & {
  type: "cancelled";
  reason: string;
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
