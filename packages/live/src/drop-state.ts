// One drop's live state: the server's snapshot, kept current by its events in `seq` order (ws-events.schema.json,
// TDD §6.2), plus the user's private `you`. Pure: the client (client.ts) decides what to do with each outcome.
//
// `seq` is the drop's last bid sequence when a message was sent, so only a `bid` advances it:
// - `bid`: `seq ≤ last` is a duplicate, `last + 1` applies, anything higher means bids were missed — a gap.
// - `registered` (before the start, `seq` 0): always applied, never deduped on `seq` (contract 0.4.0's note).
// - `you` (the private channel): in order among themselves, so one older than the last `you` is ignored; never a gap.
// - every other event: `seq < last` was sent before bids already applied (ignored), `seq > last` is a gap.
// Nothing but a snapshot applies before the first snapshot (except `you`), and another drop's message never does.
import { elapsedMs, nextPhaseAt, phaseIndex } from "@drop/core-ts";
import type { Cancelled, Closed, Paused, Pong, ServerMessage, Snapshot, You } from "./ws-types";

/** Every server message about a drop: all carry `dropId`, `seq` and `serverTime` (Base); `pong` doesn't. */
export type DropMessage = Exclude<ServerMessage, Pong>;

/** A `phase.soon` announcement: phase `index` (0-based) starts `at`, with bids resetting the clock to `resetS`. */
export interface PhaseAnnouncement {
  readonly index: number;
  readonly at: string;
  readonly resetS: number;
}

export interface DropState {
  readonly dropId: string;
  /** The latest snapshot with every applied event folded in; `seq` is the last applied bid's. */
  readonly snapshot: Snapshot | null;
  /** The user's own state; cleared when the client resubscribes (it may have missed some), until the next `you`. */
  readonly you: You | null;
  /** `seq` of the last `you` applied; -1 before the first. */
  readonly youSeq: number;
  readonly phaseSoon: PhaseAnnouncement | null;
  /** The `paused` event of the current pause (its `serverTime` is the pause time); null when not known (005). */
  readonly pause: Paused | null;
  readonly end: Closed | Cancelled | null;
}

export type Outcome = "applied" | "duplicate" | "gap" | "ignored";

const TERMINAL = new Set<Snapshot["status"]>(["CLOSED", "AWARDED", "NO_WINNER", "CANCELLED"]);

export function emptyState(dropId: string): DropState {
  return { dropId, snapshot: null, you: null, youSeq: -1, phaseSoon: null, pause: null, end: null };
}

/** The client is about to resubscribe (a gap, a reconnect): the `you` it holds may be out of date. */
export function clearYou(state: DropState): DropState {
  return state.you === null ? state : { ...state, you: null };
}

const result = (state: DropState, outcome: Outcome) => ({ state, outcome });

export function applyMessage(
  state: DropState,
  message: DropMessage,
): { state: DropState; outcome: Outcome } {
  if (message.dropId !== state.dropId) return result(state, "ignored");
  if (message.type === "snapshot") return result(fromSnapshot(state, message), "applied");
  if (message.type === "you") {
    if (message.seq < state.youSeq) return result(state, "ignored");
    return result({ ...state, you: message, youSeq: message.seq }, "applied");
  }

  const snapshot = state.snapshot;
  if (snapshot === null) return result(state, "ignored");
  const last = snapshot.seq;

  if (message.type === "registered") {
    return result(
      { ...state, snapshot: { ...snapshot, registeredCount: message.registeredCount } },
      "applied",
    );
  }
  if (message.type === "bid") {
    if (message.seq <= last) return result(state, "duplicate");
    if (message.seq > last + 1) return result(state, "gap");
  } else {
    if (message.seq < last) return result(state, "ignored");
    if (message.seq > last) return result(state, "gap");
  }

  const base = { ...snapshot, seq: message.seq, serverTime: message.serverTime };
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
      return result(
        { ...state, snapshot: { ...started, nextPhaseAt: derivedNextPhaseAt(started, nowMs) } },
        "applied",
      );
    }
    case "bid": {
      const recentBids = [
        message.bid,
        ...snapshot.recentBids.filter((row) => row.seq !== message.bid.seq),
      ].slice(0, 20);
      const phaseChanged = message.phaseIndex !== snapshot.phaseIndex;
      const next: Snapshot = {
        ...base,
        deadlineAt: message.deadlineAt,
        leaderHandle: message.leaderHandle,
        leaderPhoneMask: message.bid.phoneMask ?? null,
        bidCount: message.bidCount,
        phaseIndex: message.phaseIndex,
        resetS: message.resetS,
        recentBids,
      };
      if (phaseChanged) {
        next.nextPhaseAt = derivedNextPhaseAt(next, Date.parse(message.serverTime));
      }
      const phaseSoon =
        state.phaseSoon && state.phaseSoon.index <= message.phaseIndex ? null : state.phaseSoon;
      return result({ ...state, snapshot: next, phaseSoon }, "applied");
    }
    case "phase.soon":
      return result(
        {
          ...state,
          snapshot: { ...base, nextPhaseAt: message.at },
          phaseSoon: { index: message.nextPhaseIndex, at: message.at, resetS: message.newResetS },
        },
        "applied",
      );
    case "paused":
      return result(
        { ...state, snapshot: { ...base, status: "PAUSED" }, pause: message },
        "applied",
      );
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
      return result(
        { ...state, snapshot: { ...resumed, nextPhaseAt: nextAt }, phaseSoon, pause: null },
        "applied",
      );
    }
    case "closed":
      return result({ ...state, snapshot: { ...base, status: "CLOSED" }, end: message }, "applied");
    case "cancelled":
      return result(
        { ...state, snapshot: { ...base, status: "CANCELLED" }, end: message },
        "applied",
      );
  }
}

/** A snapshot replaces the drop's state; what it can't carry is kept only while it still describes the same thing. */
function fromSnapshot(state: DropState, snapshot: Snapshot): DropState {
  const prior = state.snapshot;
  // The same pause, still running: a PAUSED snapshot has no pause time (005), the `paused` event we saw has one.
  const samePause =
    snapshot.status === "PAUSED" &&
    prior?.status === "PAUSED" &&
    state.pause !== null &&
    (prior.pausedTotalMs ?? 0) === (snapshot.pausedTotalMs ?? 0) &&
    sameTime(prior.deadlineAt, snapshot.deadlineAt);
  const end =
    state.end !== null &&
    TERMINAL.has(snapshot.status) &&
    (state.end.type === "cancelled") === (snapshot.status === "CANCELLED")
      ? state.end
      : null;
  // A phase change announced before and still ahead.
  const soon = state.phaseSoon;
  const phaseSoon =
    soon !== null &&
    snapshot.phaseIndex === soon.index - 1 &&
    sameTime(snapshot.nextPhaseAt, soon.at)
      ? soon
      : null;
  return { ...state, snapshot, phaseSoon, pause: samePause ? state.pause : null, end };
}

const sameTime = (a: string | null | undefined, b: string | null | undefined) =>
  a != null && b != null && Date.parse(a) === Date.parse(b);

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
