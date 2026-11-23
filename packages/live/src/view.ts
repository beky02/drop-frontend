// What `useLiveDrop` returns: one drop's state as the server last told it, the connection's honesty about how fresh
// that is, and the server clock. A new frozen object on every change (useSyncExternalStore compares by reference);
// nothing in it ticks — a countdown calls `remainingMs(now)` with the shared `useNow(250)`.
import { remainingMs as remainingOnServer } from "@drop/core-ts";
import type { DropEnd, DropState, PhaseAnnouncement } from "./drop-state";
import type { Paused, Snapshot, You } from "./ws-types";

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
 */
export type Stopped = "notFound" | "replaced" | null;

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
  /** The `closed`, `cancelled` or `postponed` event, once received. */
  readonly end: DropEnd | null;
  /** The client stopped following this drop for good (F05g). */
  readonly stopped: Stopped;
  /**
   * Time left on the server's clock at the client's `clientNowMs` (its `Date.now()`), via core-ts: frozen at the pause
   * while PAUSED, 0 once ended. `null` when there is nothing to count: before the start, no deadline, no server offset
   * yet, or PAUSED without a known pause time.
   */
  remainingMs(clientNowMs: number): number | null;
}

const ENDED = new Set<Snapshot["status"]>(["CLOSED", "AWARDED", "NO_WINNER", "CANCELLED"]);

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
    previous.serverOffsetMs === serverOffsetMs;

  function remainingMs(clientNowMs: number): number | null {
    if (snapshot === null) return null;
    if (ENDED.has(snapshot.status)) return 0;
    if (snapshot.deadlineAt === null) return null;
    const deadlineMs = Date.parse(snapshot.deadlineAt);
    if (snapshot.status === "PAUSED") {
      // Stood still at the pause, on the server's clock (core-ts README, "Clock inputs"): the snapshot's `pausedAt`
      // (0.6.0), else the `paused` event's time.
      const pausedAt = pausedAtOf(snapshot, pause);
      if (pausedAt === null) return null;
      return remainingOnServer({ deadlineMs, clientNowMs: pausedAt, serverOffsetMs: 0 });
    }
    if (snapshot.status !== "LIVE" || serverOffsetMs === null) return null;
    return remainingOnServer({ deadlineMs, clientNowMs, serverOffsetMs });
  }

  return Object.freeze({
    status: snapshot?.status ?? null,
    snapshot,
    you: state.you,
    connection,
    serverOffsetMs,
    phase,
    phaseSoon: state.phaseSoon,
    pause,
    end: state.end,
    stopped,
    remainingMs: sameClock ? previous.remainingMs : remainingMs,
  });
}
