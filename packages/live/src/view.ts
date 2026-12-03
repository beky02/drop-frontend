// What `useLiveDrop` returns: one drop's state as the server last told it, the connection's honesty about how fresh
// that is, and the server clock. A new frozen object on every change (useSyncExternalStore compares by reference);
// nothing in it ticks — a countdown calls `remainingMs(now)` with the shared `useNow(250)`.
import { remainingMs as remainingOnServer } from "@drop/core-ts";
import type { DropEnd, DropState, PhaseAnnouncement } from "./drop-state";
import type { Lobby, LobbyTick, Paused, Postponed, Snapshot, You } from "./ws-types";

/**
 * - `connecting`: no snapshot yet, still trying.
 * - `live`: a snapshot on the current socket and a message within the last 3 s (and the server offset known).
 * - `stale`: there is a snapshot, but no message for 3 s: the clock still runs on the server; bid button `off` (C10).
 * - `offline`: no fresh data and the device is offline or the last attempt failed on the network (G3 / C10).
 */
export type Connection = "connecting" | "live" | "stale" | "offline";

/**
 * Why the client stopped following a drop, for good (F05g); null while it follows it.
 * - `notFound`: the server answered the `sub` with `error` NOT_FOUND (no such drop, or not published): no retry.
 * - `replaced`: the server closed this connection with 4409 (the same user opened too many; this was the oldest):
 *   the client doesn't reconnect by itself (the contract). Following again takes a new client (a reload).
 * - `noSession`: there is no session, so no ticket (0.13.0, B21: no spectators); it connects once there is one.
 */
export type Stopped = "notFound" | "replaced" | "noSession" | null;

/**
 * What the server sends this user for the drop (0.13.0): `room` (registered: the snapshot, bids, `you`), `lobby` (a
 * LIVE or PAUSED drop not joined: the clock and the counts only), or null before either (or a lifecycle-only sub).
 */
export type LiveMode = "room" | "lobby" | null;

export interface LivePhase {
  /** 0-based, the server's (`phaseIndex`), moved on at the announced `nextAt`. */
  readonly index: number;
  /** How many phases the drop has (`phases.length`). */
  readonly count: number;
  /** A bid resets the clock to this many seconds. */
  readonly resetS: number;
  /** When the next phase starts (server time, ISO); null in the last phase or when not known. */
  readonly nextAt: string | null;
}

export interface LiveDrop {
  /** The drop's status (`snapshot.status`); null until the first snapshot. */
  readonly status: Snapshot["status"] | null;
  /** The latest snapshot with every applied event folded in (`seq` is the last applied bid's). */
  readonly snapshot: Snapshot | null;
  /** The user's private state, only from `you` events; null after a resubscribe until the next one. */
  readonly you: You | null;
  readonly connection: Connection;
  /** `serverTime − Date.now()` in whole ms (TDD §6.3); null until the first pong. */
  readonly serverOffsetMs: number | null;
  readonly phase: LivePhase | null;
  /** A `phase.soon` announcement still ahead (C6's banner). */
  readonly phaseSoon: PhaseAnnouncement | null;
  /** The current pause's `paused` event (`serverTime` = the pause time); null if none or not known (005). */
  readonly pause: Paused | null;
  /** The `closed` or `cancelled` event, once received (0.13.34: a postpone ends nothing). */
  readonly end: DropEnd | null;
  /** The client stopped following this drop for good (F05g), or waits for a session. */
  readonly stopped: Stopped;
  /** Room or lobby (0.13.0). */
  readonly mode: LiveMode;
  /** The lobby's latest fields (status, deadline, phase, counts, `joinOpen`); null in the room. */
  readonly lobby: Lobby | LobbyTick | null;
  /** A V2 postpone (ADR-F12): the new start is `moved.startAt`; nothing ended. */
  readonly moved: Postponed | null;
  /** Bids each player may make: `you.maxBids` (B20), else the snapshot's, else the ladder's length; null before. */
  readonly maxBids: number | null;
  /**
   * Time left on the server's clock at the client's `clientNowMs` (its `Date.now()`), via core-ts: frozen at the pause
   * while PAUSED, 0 once ended. `null` when there is nothing to count: before the start, no deadline, no server offset
   * yet, or PAUSED without a known pause time.
   */
  remainingMs(clientNowMs: number): number | null;
}

const ENDED = new Set<Snapshot["status"]>(["CLOSED", "AWARDED", "NO_WINNER", "CANCELLED"]);

/** The `paused` event is the pause that began at `pausedAt` (or `pausedAt` isn't known, as before 0.6.0). */
const samePauseTime = (pause: Paused, pausedAt: string | null) =>
  pausedAt === null || Date.parse(pausedAt) === Date.parse(pause.pausedAt ?? pause.serverTime);

/** The status an end outside the room leaves (the lobby's own status stays LIVE): review L4. */
const END_STATUS = { closed: "CLOSED", cancelled: "CANCELLED" } as const satisfies Record<
  DropEnd["type"],
  Snapshot["status"]
>;

/**
 * When a PAUSED drop's clock stopped (server time, ms): the snapshot's `pausedAt` (0.6.0: set only while PAUSED), else
 * the `paused` event's `serverTime`; null when neither is known.
 */
export function pausedAtOf(snapshot: Snapshot, pause: Paused | null): number | null {
  const at = Date.parse(snapshot.pausedAt ?? pause?.serverTime ?? "");
  return Number.isNaN(at) ? null : at;
}

/**
 * The view of `state`. Given the `previous` view, its `phase` and `remainingMs` are reused while nothing in them
 * changed, so a memoised phase bar or clock doesn't re-render on every bid.
 */
export function toView(
  state: DropState,
  connection: Connection,
  serverOffsetMs: number | null,
  previous?: LiveDrop,
  stopped: Stopped = null,
): LiveDrop {
  const { snapshot, pause } = state;
  const old = previous?.phase ?? null;
  const phase: LivePhase | null =
    snapshot && snapshot.phaseIndex !== null && snapshot.resetS !== null
      ? old !== null &&
        old.index === snapshot.phaseIndex &&
        old.count === snapshot.phases.length &&
        old.resetS === snapshot.resetS &&
        old.nextAt === snapshot.nextPhaseAt
        ? old
        : Object.freeze({
            index: snapshot.phaseIndex,
            count: snapshot.phases.length,
            resetS: snapshot.resetS,
            nextAt: snapshot.nextPhaseAt,
          })
      : null;
  const sameClock =
    previous !== undefined &&
    previous.snapshot === snapshot &&
    previous.pause === pause &&
    previous.lobby === state.lobby &&
    previous.end === state.end &&
    previous.serverOffsetMs === serverOffsetMs;

  const { lobby } = state;
  function remainingMs(clientNowMs: number): number | null {
    if (snapshot === null) {
      // The lobby's clock (0.13.0): the same rules, from its own fields.
      if (lobby === null || state.end !== null || lobby.deadlineAt === null) return null;
      const deadlineMs = Date.parse(lobby.deadlineAt);
      if (lobby.status === "PAUSED") {
        // The pause's own figure only for this pause (L3); else worked out from the lobby's times.
        if (pause?.remainingMs !== undefined && samePauseTime(pause, lobby.pausedAt)) {
          return pause.remainingMs;
        }
        const pausedAt = Date.parse(lobby.pausedAt ?? "");
        if (Number.isNaN(pausedAt)) return null;
        return remainingOnServer({ deadlineMs, clientNowMs: pausedAt, serverOffsetMs: 0 });
      }
      if (serverOffsetMs === null) return null;
      return remainingOnServer({ deadlineMs, clientNowMs, serverOffsetMs });
    }
    if (ENDED.has(snapshot.status)) return 0;
    if (snapshot.deadlineAt === null) return null;
    const deadlineMs = Date.parse(snapshot.deadlineAt);
    if (snapshot.status === "PAUSED") {
      // 0.13.0 (B21): the `paused` event says the clock's time left at the pause; read it as it is, for this pause.
      if (pause?.remainingMs !== undefined && samePauseTime(pause, snapshot.pausedAt ?? null)) {
        return pause.remainingMs;
      }
      // Stood still at the pause, on the server's clock (core-ts README, "Clock inputs"): the snapshot's `pausedAt`
      // (0.6.0), else the `paused` event's time.
      const pausedAt = pausedAtOf(snapshot, pause);
      if (pausedAt === null) return null;
      return remainingOnServer({ deadlineMs, clientNowMs: pausedAt, serverOffsetMs: 0 });
    }
    if (snapshot.status !== "LIVE" || serverOffsetMs === null) return null;
    return remainingOnServer({ deadlineMs, clientNowMs, serverOffsetMs });
  }

  const maxBids = state.you?.maxBids ?? snapshot?.maxBids ?? snapshot?.ladderSantim.length ?? null;
  return Object.freeze({
    status:
      snapshot?.status ??
      (state.end !== null ? END_STATUS[state.end.type] : state.lobby?.status) ??
      null,
    snapshot,
    you: state.you,
    connection,
    serverOffsetMs,
    phase,
    phaseSoon: state.phaseSoon,
    pause,
    end: state.end,
    stopped,
    mode: snapshot !== null ? "room" : state.lobby !== null ? "lobby" : null,
    lobby: state.lobby,
    moved: state.moved,
    maxBids,
    remainingMs: sameClock ? previous.remainingMs : remainingMs,
  });
}
