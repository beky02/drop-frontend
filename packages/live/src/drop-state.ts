// One drop's live state: the server's snapshot, kept current by its events in `seq` order (ws-events.schema.json,
// TDD §6.2), plus the user's private `you`. Pure: the client (client.ts) decides what to do with each outcome.
//
// `seq` is the drop's last bid sequence when a message was sent, so only a `bid` advances it:
// - `bid`: `seq ≤ last` is a duplicate, `last + 1` applies, anything higher means bids were missed — a gap. Since
//   0.6.0 one message can stand for bids `fromSeq`..`seq`: a gap only if `fromSeq > last + 1`; its rows at or
//   below `last` (it can overlap a snapshot) aren't added again.
// - `registered` (before the start, `seq` 0): always applied, never deduped on `seq` (contract 0.4.0's note).
// - a `bid` on a SCHEDULED drop: a gap (its `started` was missed; F07a).
// - `you` (the private channel): in order among themselves, so one older than the last `you` is ignored; never a gap.
// - every other (lifecycle) event: applied at the last bid's seq — it carries the seq of the bid before it, so it is
//   never deduped on seq, and a repeat applies again (0.5.0: delivery is at least once). `seq > last` means bids were
//   missed, and `seq < last` came out of order (it disagrees with what we hold): both resubscribe, the snapshot wins.
// Nothing but a snapshot applies before the first snapshot (except `you`), another drop's message never does, and a
// type this build doesn't know (an additive one from a newer contract) is ignored.
//
// While the client resyncs a gap, `foldAhead` still takes each newer bid's clock, leader and count (TDD §6.2: the
// gateway always sends the latest deadline and leader) — the rows wait for the snapshot. And the user's `you` never
// says "leading" once a newer bid is known: a leader can't bid (ALREADY_LEADING), so a newer bid is someone else's.
import { elapsedMs, nextPhaseAt, phaseIndex } from "@drop/core-ts";
import type {
  Bid,
  Cancelled,
  Closed,
  Error as ChannelError,
  Lobby,
  LobbyTick,
  Paused,
  Pong,
  Postponed,
  ServerMessage,
  Snapshot,
  You,
} from "./ws-types";

/**
 * Every server message about a drop: all carry `dropId`, `seq` and `serverTime` (Base). `pong` doesn't, and
 * `error` (0.6.0: a `sub` the channel can't serve) has no `seq`: neither changes a drop's state.
 */
export type DropMessage = Exclude<ServerMessage, Pong | ChannelError>;

/** A `phase.soon` announcement: phase `index` (0-based) starts `at`, with bids resetting the clock to `resetS`. */
export interface PhaseAnnouncement {
  readonly index: number;
  readonly at: string;
  readonly resetS: number;
}

export interface DropState {
  readonly dropId: string;
  /**
   * The latest snapshot with every applied event folded in; `seq` is the last applied bid's. Its `recentBids` are
   * newest first (the server sends a snapshot's oldest first).
   */
  readonly snapshot: Snapshot | null;
  /** The user's own state; cleared when the client resubscribes (it may have missed some), until the next `you`. */
  readonly you: You | null;
  /** `seq` of the last `you` applied; -1 before the first. */
  readonly youSeq: number;
  readonly phaseSoon: PhaseAnnouncement | null;
  /** The `paused` event of the current pause (its `serverTime` is the pause time); null when not known (005). */
  readonly pause: Paused | null;
  /**
   * How the drop ended: closed or cancelled. A postpone ends nothing (0.13.34, B25a: no funding gate; every `postponed`
   * is an admin's new start): it is `moved`.
   */
  readonly end: DropEnd | null;
  /**
   * The lobby (0.13.0, B21): what a user who hasn't joined a LIVE or PAUSED drop is sent instead of the room — the
   * latest `lobby` or `lobby.tick` (the clock and the counts). Null in the room: a snapshot replaces it.
   */
  readonly lobby: Lobby | LobbyTick | null;
  /** The latest postpone (ADR-F12): the drop stays SCHEDULED with the new start. */
  readonly moved: Postponed | null;
  /** While resyncing: the newest bid past `snapshot.seq` whose clock and leader are shown (its row isn't yet). */
  readonly aheadSeq: number | null;
}

export type Outcome = "applied" | "duplicate" | "gap" | "ignored";

export type DropEnd = Closed | Cancelled;

/** The statuses each kind of end leaves a drop in: a snapshot keeps the end it agrees with. */
const END_STATUSES: Record<DropEnd["type"], ReadonlySet<Snapshot["status"]>> = {
  closed: new Set(["CLOSED", "AWARDED", "NO_WINNER"]),
  cancelled: new Set(["CANCELLED"]),
};

/**
 * A postpone's new start (0.13.34 requires it). An older server's funding-gate postpone has none: not this contract's
 * message, so it is ignored (never an end, never a start the drop hasn't got); REST still says what the drop is.
 */
const newStartOf = (message: Postponed) =>
  typeof message.startAt === "string" ? message.startAt : null;

export function emptyState(dropId: string): DropState {
  return {
    dropId,
    snapshot: null,
    you: null,
    youSeq: -1,
    phaseSoon: null,
    pause: null,
    end: null,
    aheadSeq: null,
    lobby: null,
    moved: null,
  };
}

/** The client is about to resubscribe (a gap, a reconnect): the `you` it holds may be out of date. */
export function clearYou(state: DropState): DropState {
  return state.you === null ? state : { ...state, you: null };
}

const KNOWN = new Set<string>([
  "snapshot",
  "registered",
  "started",
  "bid",
  "phase.soon",
  "paused",
  "resumed",
  "closed",
  "cancelled",
  "postponed",
  "you",
  "lobby",
  "lobby.tick",
] satisfies DropMessage["type"][]);

const result = (state: DropState, outcome: Outcome) => ({ state, outcome });
const applied = (state: DropState) => result(settled(state), "applied");

/** The newest bid we know of, rows applied or not. */
const latestSeq = (state: DropState) => Math.max(state.snapshot?.seq ?? -1, state.aheadSeq ?? -1);

/**
 * `you.isLeader` is false once a bid newer than that `you` is known (a leader can't bid again), and always on a
 * cancelled drop (0.5.0: nobody leads a drop that was cancelled).
 */
function settled(state: DropState): DropState {
  const { you } = state;
  const cancelled = state.snapshot?.status === "CANCELLED";
  if (!you?.isLeader || (!cancelled && latestSeq(state) <= you.seq)) return state;
  return { ...state, you: { ...you, isLeader: false } };
}

/**
 * A bid's facts beyond its row: the clock, the leader, the count and the phase. The phase never goes back (a bid sent
 * just before a boundary can arrive after the client moved on). The bid carries the bidder's mask: the leader's only
 * when the handles agree — otherwise "number hidden", never someone else's number.
 */
function withBid(snapshot: Snapshot, bid: Bid, extra: Partial<Snapshot>): Snapshot {
  const back = snapshot.phaseIndex !== null && bid.phaseIndex < snapshot.phaseIndex;
  const next: Snapshot = {
    ...snapshot,
    deadlineAt: bid.deadlineAt,
    leaderHandle: bid.leaderHandle,
    leaderPhoneMask: bid.bid.handle === bid.leaderHandle ? (bid.bid.phoneMask ?? null) : null,
    bidCount: bid.bidCount,
    ...(back ? {} : { phaseIndex: bid.phaseIndex, resetS: bid.resetS }),
    ...extra,
  };
  if (!back && bid.phaseIndex !== snapshot.phaseIndex) {
    next.nextPhaseAt = derivedNextPhaseAt(next, Date.parse(bid.serverTime));
  }
  return next;
}

const clearedSoon = (soon: PhaseAnnouncement | null, phase: number | null) =>
  soon && phase !== null && soon.index <= phase ? null : soon;

/**
 * While the client waits for the snapshot that resolves a gap: a bid newer than anything known still moves the
 * clock, the leader and the count; its row (and `seq`) wait for the snapshot, which replaces all of it.
 */
export function foldAhead(state: DropState, bid: Bid): DropState {
  const snapshot = state.snapshot;
  if (bid.dropId !== state.dropId || snapshot === null || bid.seq <= latestSeq(state)) return state;
  const next = withBid(snapshot, bid, {});
  return settled({
    ...state,
    snapshot: next,
    aheadSeq: bid.seq,
    phaseSoon: clearedSoon(state.phaseSoon, next.phaseIndex),
  });
}

export function applyMessage(
  state: DropState,
  message: DropMessage,
): { state: DropState; outcome: Outcome } {
  if (message.dropId !== state.dropId || !KNOWN.has(message.type)) return result(state, "ignored");
  if (message.type === "snapshot") return applied(fromSnapshot(state, message));
  if (message.type === "you") {
    if (message.seq < state.youSeq) return result(state, "ignored");
    return applied({ ...state, you: message, youSeq: message.seq });
  }

  if (message.type === "lobby" || message.type === "lobby.tick") {
    // A tick replaces what is shown; one older than the lobby held (around a handover) is ignored.
    const held = state.lobby;
    if (held !== null && Date.parse(message.serverTime) < Date.parse(held.serverTime)) {
      return result(state, "ignored");
    }
    // Older than the room held (a superseded sub's answer, delivered again or late): the newer room wins (F23a L1).
    const room = state.snapshot;
    if (room !== null && Date.parse(message.serverTime) < Date.parse(room.serverTime)) {
      return result(state, "ignored");
    }
    // The pause held belongs to this lobby only while it shows the same pause (review L3): a re-sub's lobby or a
    // tick after a resume and a new pause replaces it.
    const samePause =
      message.status === "PAUSED" &&
      state.pause !== null &&
      sameTime(pausedAtOfEvent(state.pause), message.pausedAt);
    // A `lobby` answers a `sub` as a snapshot does: it replaces the room held before (the user isn't in the drop now,
    // F23a); a tick only updates it.
    if (message.type === "lobby") {
      return applied({
        ...state,
        snapshot: null,
        you: null,
        youSeq: -1,
        phaseSoon: null,
        aheadSeq: null,
        end: null,
        lobby: message,
        pause: samePause ? state.pause : null,
      });
    }
    return applied({ ...state, lobby: message, pause: samePause ? state.pause : null });
  }

  const snapshot = state.snapshot;
  // No room: a lobby sub, or a lifecycle-only one (a SCHEDULED drop the user hasn't joined). The gap rule is for room
  // subs only (0.13.0): lifecycle messages apply as they come.
  if (snapshot === null) return outsideRoom(state, message);
  const last = snapshot.seq;

  if (message.type === "registered") {
    return applied({
      ...state,
      snapshot: { ...snapshot, registeredCount: message.registeredCount },
    });
  }
  if (message.type === "bid") {
    if (message.seq <= last) return result(state, "duplicate");
    // A bid only follows `started`. One on a drop held as SCHEDULED means it was missed (dropped while a `sub` waited,
    // answered by a snapshot read just before the start): the snapshot decides, or bids would pile onto a drop that
    // never starts here (F07a review L1). At most one `sub` per snapshot wait: bids during it are folded ahead.
    if (snapshot.status === "SCHEDULED") return result(state, "gap");
    // 0.6.0: one message can stand for bids fromSeq..seq; it is a gap only if its first bid isn't the next one.
    if ((message.fromSeq ?? message.seq) > last + 1) return result(state, "gap");
  } else if (message.seq !== last) {
    // Ahead: bids were missed. Behind: out of order — never deduped (0.5.0), the snapshot decides.
    return result(state, "gap");
  }

  // `pausedAt` is set only while PAUSED (0.6.0): every lifecycle event but `paused` clears it, `paused` sets its own
  // time (0.13.0: its `pausedAt`), so a snapshot's old pause time never outlives its pause (review C1/S1).
  const base = { ...snapshot, seq: message.seq, serverTime: message.serverTime, pausedAt: null };
  switch (message.type) {
    case "started": {
      const started: Snapshot = {
        ...base,
        status: "LIVE",
        startedAt: message.startedAt,
        pausedTotalMs: 0,
        deadlineAt: message.deadlineAt,
        phaseIndex: 0,
        resetS: message.resetS,
      };
      const nowMs = Date.parse(message.startedAt);
      return applied({
        ...state,
        snapshot: { ...started, nextPhaseAt: derivedNextPhaseAt(started, nowMs) },
        moved: null,
      });
    }
    case "bid": {
      // A coalesced message's rows come oldest first and can overlap what we hold: only those above `last`, newest
      // first, 20 at most; an older seq never gets here (duplicate), so no row repeats.
      const rows = (message.recentBids ?? [message.bid]).filter((row) => row.seq > last).reverse();
      const next = withBid(snapshot, message, {
        seq: message.seq,
        serverTime: message.serverTime,
        recentBids: [...rows, ...snapshot.recentBids].slice(0, 20),
      });
      return applied({
        ...state,
        snapshot: next,
        phaseSoon: clearedSoon(state.phaseSoon, next.phaseIndex),
      });
    }
    case "phase.soon":
      return applied({
        ...state,
        snapshot: { ...base, nextPhaseAt: message.at },
        phaseSoon: { index: message.nextPhaseIndex, at: message.at, resetS: message.newResetS },
      });
    case "paused":
      return applied({
        ...state,
        snapshot: { ...base, status: "PAUSED", pausedAt: message.pausedAt ?? message.serverTime },
        pause: message,
      });
    case "resumed": {
      const resumed: Snapshot = {
        ...base,
        status: "LIVE",
        deadlineAt: message.deadlineAt,
        pausedTotalMs: message.pausedTotalMs,
      };
      // The pause pushed the next phase later: take it again from core-ts (null without a start time).
      const nextAt = derivedNextPhaseAt(resumed, Date.parse(message.serverTime));
      const phaseSoon =
        state.phaseSoon && nextAt !== null && resumed.phaseIndex === state.phaseSoon.index - 1
          ? { ...state.phaseSoon, at: nextAt }
          : null;
      return applied({
        ...state,
        snapshot: { ...resumed, nextPhaseAt: nextAt },
        phaseSoon,
        pause: null,
      });
    }
    case "closed":
      return applied({ ...state, snapshot: { ...base, status: "CLOSED" }, end: message });
    case "cancelled":
      return applied({ ...state, snapshot: { ...base, status: "CANCELLED" }, end: message });
    case "postponed": {
      // A new start (ADR-F12; 0.13.34: always): the drop stays SCHEDULED, entries carry over, nothing ends.
      const startAt = newStartOf(message);
      // None: an older server's funding gate (before 0.13.34). Not a move and not an end here: the snapshot
      // decides (one `sub`; that server's says POSTPONED), or the held SCHEDULED would outrank REST and count to
      // 0:00 (review L1).
      if (startAt === null) return result(state, "gap");
      return applied({ ...state, snapshot: { ...base, startAt }, moved: message });
    }
    default:
      return result(state, "ignored");
  }
}

/**
 * A lifecycle message for a drop the user follows without its room: in the lobby (LIVE or PAUSED, not joined) or
 * lifecycle-only (SCHEDULED, not joined). Never a gap; a `lobby` follows `started`, and ticks follow a pause.
 */
function outsideRoom(
  state: DropState,
  message: DropMessage,
): { state: DropState; outcome: Outcome } {
  const { lobby } = state;
  switch (message.type) {
    case "closed":
    case "cancelled":
      return applied({ ...state, end: message });
    case "postponed":
      // Without a new start (an older server's gate): ignored, never a gap here (a lifecycle sub gets no snapshot);
      // REST's status rules outside the room.
      return newStartOf(message) === null
        ? result(state, "ignored")
        : applied({ ...state, moved: message });
    case "paused":
      if (lobby === null) return result(state, "ignored");
      return applied({
        ...state,
        lobby: {
          ...lobby,
          status: "PAUSED",
          pausedAt: pausedAtOfEvent(message),
          seq: message.seq,
          serverTime: message.serverTime, // a tick sent before the pause is older now (L3)
        },
        pause: message,
      });
    case "resumed":
      if (lobby === null) return result(state, "ignored");
      return applied({
        ...state,
        lobby: {
          ...lobby,
          status: "LIVE",
          pausedAt: null,
          deadlineAt: message.deadlineAt,
          seq: message.seq,
          serverTime: message.serverTime,
        },
        pause: null,
      });
    default:
      // `started` (its lobby follows), `registered`, `phase.soon`: nothing the lobby shows changes until its tick.
      return result(state, "ignored");
  }
}

/** A snapshot replaces the drop's state; what it can't carry is kept only while it still describes the same thing. */
function fromSnapshot(state: DropState, snapshot: Snapshot): DropState {
  const prior = state.snapshot;
  // The same pause, still running: keep the `paused` event we saw (its reason). The time itself is the snapshot's
  // `pausedAt` since 0.6.0 (view.ts reads it first); before 0.6.0 a PAUSED snapshot had none (005).
  const samePause =
    snapshot.status === "PAUSED" &&
    prior?.status === "PAUSED" &&
    state.pause !== null &&
    (prior.pausedTotalMs ?? 0) === (snapshot.pausedTotalMs ?? 0) &&
    sameTime(prior.deadlineAt, snapshot.deadlineAt);
  const end =
    state.end !== null && END_STATUSES[state.end.type].has(snapshot.status) ? state.end : null;
  // A phase change announced before and still ahead.
  const soon = state.phaseSoon;
  const phaseSoon =
    soon !== null &&
    snapshot.phaseIndex === soon.index - 1 &&
    sameTime(snapshot.nextPhaseAt, soon.at)
      ? soon
      : null;
  // 0.6.0: the server sends its last 20 rows oldest first; the feed holds them newest first, the order bids are
  // added in (sorted on seq, so either order shows right). A copy: the message itself isn't changed.
  const recentBids = [...snapshot.recentBids].sort((a, b) => b.seq - a.seq);
  return {
    ...state,
    snapshot: { ...snapshot, recentBids },
    phaseSoon,
    pause: samePause ? state.pause : null,
    end,
    aheadSeq: null,
    // The room now (a join, then `sub` again): the lobby is gone; a moved start is in the snapshot's `startAt`, and
    // is news only while the drop is still SCHEDULED (review Q5).
    lobby: null,
    moved: snapshot.status === "SCHEDULED" ? state.moved : null,
  };
}

const sameTime = (a: string | null | undefined, b: string | null | undefined) =>
  a != null && b != null && Date.parse(a) === Date.parse(b);

/** When a `paused` event's pause began: its `pausedAt` (0.13.0), else its `serverTime`. */
export const pausedAtOfEvent = (paused: Paused) => paused.pausedAt ?? paused.serverTime;

/**
 * When the phase after the current one starts, from the drop's start time and pauses (core-ts, the server's rule);
 * `null` without a start time, in the last phase, or when the server's numbers don't add up (core-ts refuses them).
 */
function derivedNextPhaseAt(snapshot: Snapshot, nowMs: number): string | null {
  const clock = runningClock(snapshot, nowMs);
  if (clock === null) return null;
  try {
    const at = nextPhaseAt({ ...clock, phases: snapshot.phases });
    return at === null ? null : new Date(at).toISOString();
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

function runningClock(snapshot: Snapshot, nowMs: number) {
  if (snapshot.startedAt == null) return null;
  return {
    startedAtMs: Date.parse(snapshot.startedAt),
    pausedTotalMs: snapshot.pausedTotalMs ?? 0,
    nowMs,
  };
}

/**
 * Move a live drop into the phase its running time has reached at the server's `serverNowMs` (the client calls it
 * at the announced `nextPhaseAt`): never backwards, never while paused. With a start time the phase comes from
 * core-ts (several at once if the page slept); without one, one step to the announced phase.
 */
export function advancePhase(state: DropState, serverNowMs: number): DropState {
  const snapshot = state.snapshot;
  if (
    snapshot === null ||
    snapshot.status !== "LIVE" ||
    snapshot.phaseIndex === null ||
    snapshot.nextPhaseAt === null ||
    serverNowMs < Date.parse(snapshot.nextPhaseAt)
  ) {
    return state;
  }
  const current = snapshot.phaseIndex;
  let index = Math.min(state.phaseSoon?.index ?? current + 1, snapshot.phases.length - 1);
  const clock = runningClock(snapshot, serverNowMs);
  if (clock !== null) {
    try {
      index = Math.max(index, phaseIndex(elapsedMs(clock), snapshot.phases));
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
    }
  }
  if (index <= current || snapshot.phases[index] === undefined) return state;
  const announced = state.phaseSoon?.index === index ? state.phaseSoon : null;
  const next: Snapshot = {
    ...snapshot,
    phaseIndex: index,
    resetS: announced?.resetS ?? snapshot.phases[index]!.resetS,
  };
  return {
    ...state,
    snapshot: { ...next, nextPhaseAt: derivedNextPhaseAt(next, serverNowMs) },
    phaseSoon: state.phaseSoon && state.phaseSoon.index <= index ? null : state.phaseSoon,
  };
}
