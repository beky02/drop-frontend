// Generated from contracts/ws-events.schema.json (contract VERSION 0.13.42) by `pnpm contract:sync`.
// Do not edit: change the contract in drop-backend, then sync (contracts/SYNC.md).

/**
 * wss://<api>/v1/live?ticket=<one-time ticket>: take the url from POST /live/ticket, one ticket per connection. Client sends ClientMessage; server sends ServerMessage. V2 (0.13.0; marks as in openapi.yaml: x-implemented false with x-task, x-pending): a ticket needs a session (B21a, 0.13.15). sub to a drop you are registered in gives the room: snapshot, bids, you, lifecycle messages. sub to a LIVE or PAUSED drop you aren't registered in gives the lobby: a lobby message, then lobby.tick (at most one a second, only when something changed) and the lifecycle messages, never bids or you. sub to a SCHEDULED drop you aren't registered in gives its lifecycle messages only (started, cancelled, postponed); after started the server sends that sub a lobby, then lobby.tick. sub to a drop that has ended gives its snapshot to anyone (its log is public then); after that snapshot, someone who wasn't in the drop gets only lifecycle messages. After joining, send sub again for the room. The gap rule below is for room subs only: a lobby sub never gets bid messages, so a lifecycle message whose seq is ahead of the last lobby seq is not a gap and needs no re-sub. All times are RFC 3339 UTC with milliseconds. Clients may ping every 2 s or more (GET /config live.minPingIntervalMs). Every server message carries serverTime (the server's estimate of the database clock, which decides every deadline); all but pong carry dropId, and all but pong and error carry seq (the drop's last bid sequence at send time). Delivery is at least once, and around an engine handover not strictly in order. Dedupe only bid messages on seq (skip a bid whose seq you already applied). A bid message may stand for several bids (fromSeq to seq, coalesced: about 5 bid messages per second per drop at most, a server setting). There is a gap when a bid's fromSeq (its seq when it has no fromSeq) is more than 1 above the last bid seq you applied, or a lifecycle message's seq is ahead of it: send sub again for a fresh snapshot. A you or registered ahead of it is not a gap (a you can arrive up to about 200 ms before the bid message it follows). Never dedupe other messages on seq: a lifecycle message (started, phase.soon, paused, resumed, closed, cancelled, postponed) carries the seq of the last bid before it, the same seq as that bid; apply every one, and send sub again whenever one disagrees with what you hold (the snapshot always wins). On one socket, nothing newer than a sub's answer (its snapshot, or its lobby) comes before it: messages for that drop that arrive while the server reads it are held and sent after it, without the bids and you it already covers. A lifecycle message or registered count the answer already reflects may still follow it: apply it as always (applying it again is harmless). Per socket, not across a replaced one (0.13.40). The server may also send a snapshot you didn't ask for (it lost its event feed), or to a lobby sub a lobby you didn't ask for (after started, or after it lost its event feed; then also a snapshot if the drop ended meanwhile): replace what you hold for that drop with it, as after a sub. registered and you have their own rules below. Close codes: 4401 = no valid ticket, or the session ended or the account stopped being active (checked at connect and about every minute): get a new ticket (if POST /live/ticket answers 401 or 403, sign in again); 4409 = the same user has more than 5 connections on one server and this one, their oldest, was closed: don't reconnect automatically; 1008 = too many messages (more than 30 in 10 s by default), or more than 5 NOT_FOUND answers on one connection; 1009 = a message over 4096 bytes: a client bug, don't resend it; 1012 = the server is restarting; 1013 = try again later (the server lost its event feed, is full, couldn't reach its database or Redis, or this client read too slowly). After 1008, 1012, 1013 or any other close (1000, 1006 on a network drop, 1011), reconnect with backoff and a new ticket. Bids are NOT sent over the socket; use POST /drops/{id}/bids.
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
  | Lobby
  | LobbyTick
  | Pong
  | Error;
/**
 * The drop as the server holds it, in answer to sub, or unasked after the server lost its event feed: replace your state for this drop. The clock fields depend on status. SCHEDULED, POSTPONED, CANCELLED: deadlineAt, phaseIndex, resetS and nextPhaseAt are null (no running clock). LIVE: as read, at most about a second before serverTime (a snapshot is shared for up to a second): compute the phase from phases, startedAt and pausedTotalMs if you need it to the millisecond. PAUSED: frozen at pausedAt (time left = deadlineAt - pausedAt; time to the next phase = nextPhaseAt - pausedAt) until resumed. AWARDED, NO_WINNER: frozen at the close (deadlineAt = the close time), nextPhaseAt null; GET /drops/{id}/result has the rest. A drop whose prize was later delivered or forfeited still shows AWARDED. A user registered in the drop gets a you right after the snapshot, with the same seq. A sub you aren't registered in gets no snapshot of a SCHEDULED, LIVE or PAUSED drop (lifecycle messages, or the lobby: see the top); an ended drop's snapshot is sent to anyone (its log is public then), with isRegistered false for someone who wasn't in it.
 */
export type Snapshot = Base & {
  type: "snapshot";
  status:
    | "SCHEDULED"
    | "POSTPONED"
    | "LIVE"
    | "PAUSED"
    | "CLOSED"
    | "AWARDED"
    | "NO_WINNER"
    | "CANCELLED";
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
   * false = not registered (only an ended drop's snapshot goes to someone not in it): no bid bar
   */
  isRegistered: boolean;
  /**
   * Bids each player may make: the ladder's length
   */
  maxBids: number;
};
export type IsoTime = string;
/**
 * To players only (a lobby gets the count on lobby.tick). Before the start and while LIVE (late joins, B20a), after joins and leaves: about one per second per drop at most, with the count read when it is sent. seq is the drop's bid sequence (0 until the first bid), so do NOT dedupe registered events on seq: every one carries a fresh count. registeredCount may still lag by a join or two; show the latest one received and trust the snapshot (and GET /drops/{id} with a token: a shared, token-less answer may be up to 5 s older than this event, B31) for the exact number.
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
 * Two admins paused the drop: bids and joins are refused and the clock and the phases stand still until resumed. reason is the admin's public reason. pausedAt: when the pause began (the drop's time: never before its last bid, or its start before the first; as a snapshot's pausedAt); remainingMs: the clock's time left then, the drop's deadlineAt (snapshot, lobby) minus pausedAt, in ms: show it frozen until resumed. After a database clock step back pausedAt can be a little later than this message's serverTime: show remainingMs, don't derive the pause's age from serverTime.
 */
export type Paused = Base & {
  type: "paused";
  reason: string;
  pausedAt: IsoTime;
  remainingMs: number;
};
/**
 * LIVE again. deadlineAt = now + the longer of the time left at the pause and the current reset, uncapped (no hard stop since B26a). pausedTotalMs = all paused time so far: phases count live time only (elapsed = now - startedAt - pausedTotalMs).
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
 * Two admins cancelled the drop: every entry fee and bid fee paid in it is back in its owner's balance. reason is the admin's public reason. Refetch GET /drops/{id}/me and the wallet.
 */
export type Cancelled = Base & {
  type: "cancelled";
  reason: string;
};
/**
 * An admin moved the drop's start (B25, 0.13.32; POST /admin/drops/{dropId}/postpone): it stays SCHEDULED, startAt is the new start and postponedFromStartAt the first one (set by the first postpone, kept through later ones); registrations and entry fees carry over (nothing is refunded) and joining stays open (also once it is live, until 0:00). Show the new countdown and 'Moved to …'. Sent with the seq of the drop's last bid (0: it hasn't started). Since 0.13.34 (B25a: no funding gate) every postponed message carries startAt and postponedFromStartAt; the funding gate's postponed without them (the drop stopped, entries refunded) is no longer sent. Refetch GET /drops/{id}/me.
 */
export type Postponed = Base & {
  type: "postponed";
  /**
   * The new start
   */
  startAt: string;
  /**
   * The drop's first start (set by the first postpone, kept through later ones)
   */
  postponedFromStartAt: string;
};
/**
 * Private: sent only to the signed-in user it belongs to, for a drop they are registered in: right after each snapshot (with its seq), after each of their bids and after they are outbid. seq is the bid sequence this state follows (the same seq as that bid event), so never dedupe a you against public events; apply a you only if its seq is not older than the last you applied (two bids committing close together can send them out of order). A you can arrive before the bid message it follows (bid messages may wait up to 200 ms to be coalesced). The outbid user's you is best effort: also derive "not leading" from bid.leaderHandle. After joining, send sub again to get yours. spentSantim = entry fee + bid fees paid from the balance; freeTokens is deprecated (0.13.0, paid bids only): always 0 (0.13.2). The limit fields stay while safer play is off (GET /config flags.saferPlay): don't show them then.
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
  /**
   * @deprecated
   * Always 0 (paid bids only, 0.13.2)
   */
  freeTokens: number;
  /**
   * The ladder's length (NO_BIDS_LEFT once bidsUsed reaches it)
   */
  maxBids: number;
  isLeader: boolean;
  todaySpentSantim: number;
  dailyLimitSantim: number;
  monthSpentSantim: number;
  monthlyLimitSantim: number;
  /**
   * A break or self-exclusion still running, as GET /me breakUntil. While safer play is off one doesn't stop a bid, so the bidder's own you after a bid can carry it too (B20c)
   */
  breakUntil: string | null;
};
/**
 * The lobby view of a LIVE or PAUSED drop you aren't registered in (V2: no watching without paying): its clock and counts only, in answer to sub, and unasked after started (to a sub of the SCHEDULED drop) or after the server lost its event feed. Lifecycle messages still come to a lobby sub; closed names the winner (the drop is over, its result public). seq is the drop's latest bid seq, serverTime the clock offset's. Lobby subs never get bid or you messages; the gap rule doesn't apply. Join, then sub again for the room.
 */
export type Lobby = Base &
  LobbyFields & {
    type: "lobby";
    status?: unknown;
    deadlineAt?: unknown;
    pausedAt?: unknown;
    phase?: unknown;
    nextPhaseAt?: unknown;
    registeredCount?: unknown;
    bidCount?: unknown;
    joinOpen?: unknown;
  };
/**
 * The lobby's update: the same fields as lobby, at most one a second per drop and only when one of them changed: a bid (deadlineAt, bidCount), a join (registeredCount), a pause or resume (status, pausedAt, deadlineAt, joinOpen), and with no message at all a phase reached (phase, nextPhaseAt) or 0:00 (joinOpen false). Replace what you show with it. None after closed or cancelled.
 */
export type LobbyTick = Base &
  LobbyFields & {
    type: "lobby.tick";
    status?: unknown;
    deadlineAt?: unknown;
    pausedAt?: unknown;
    phase?: unknown;
    nextPhaseAt?: unknown;
    registeredCount?: unknown;
    bidCount?: unknown;
    joinOpen?: unknown;
  };

export interface Base {
  type: string;
  dropId: Uuid;
  seq: number;
  serverTime: IsoTime;
}
export interface Phase {
  fromS: number;
  resetS: number;
  /**
   * The phase's name (B26b, 0.13.28), as openapi Phase.kind: in this order, each at most once, the last FINAL or LAST. Show phases by kind, not by index (FINAL and LAST in red; LAST is 'Last call': read its resetS, 10 s by default); the server's kind is the authority, never infer it from the index or the reset. null only on every phase of a drop of 6-8 phases made before 0.13.36 (admin create takes 1-5 phases, each with its kind, since): a null kind has no phase word and no FINAL/LAST red (show a neutral phase, its number), never a name taken from the index. Never hashed.
   */
  kind: "WARMUP" | "HEATING" | "HOT" | "FINAL" | "LAST" | null;
}
export interface BidRow {
  seq: number;
  handle: string;
  /**
   * Only if the bidder opted in; null = show 'Verified · number hidden'
   */
  phoneMask?: string | null;
  at: IsoTime;
}
export interface LobbyFields {
  status: "LIVE" | "PAUSED";
  /**
   * PAUSED: frozen at the pause (time left = deadlineAt - pausedAt)
   */
  deadlineAt: string | null;
  /**
   * Set only while PAUSED: when the pause began
   */
  pausedAt: string | null;
  phase: {
    index: number;
    /**
     * The phase's name (B26b, 0.13.28): the kind of the drop's phase at index, as phase.kind (null only for a drop of 6-8 phases made before 0.13.36: a neutral phase, never a name taken from the index)
     */
    kind: "WARMUP" | "HEATING" | "HOT" | "FINAL" | "LAST" | null;
    resetS: number;
  };
  nextPhaseAt: string | null;
  registeredCount: number;
  bidCount: number;
  /**
   * Joining is open now (a LIVE drop before deadlineAt)
   */
  joinOpen: boolean;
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
