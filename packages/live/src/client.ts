// The live client (TDD §6): one WebSocket for every drop the app follows, a one-time ticket from `POST /live/ticket`
// per attempt, `sub` per drop, events applied in `seq` order (drop-state.ts), a gap → one resubscribe, `stale` after
// 3 s without a message, a quiet socket replaced after 6 s, reconnect with backoff 0.5 → 8 s, and time sync from
// `ping` every 2 s (contract request 005's stopgap until the server sends a heartbeat; F05 plan gate C1).
//
// F76, the socket's lifetime for 10,000 players: hidden, the socket is held (5 min while a followed drop runs or starts
// within 10 min, else 30 s) with no app ping, and its rooms `unsub`bed after 10 s so the server sends a hidden page
// nothing; back, they `sub` again (a fresh snapshot, no ticket) and the socket must answer within 5 s; the last screen
// gone, it stays 60 s for the next one; a failure the server caused backs off with full jitter up to 30 s.
//
// The server is always right: nothing here guesses. `you` comes only from `you` events and is cleared whenever the
// client resubscribes (it may have missed one); `onSnapshot` lets the app refetch the user's state meanwhile (005).
import { toProblem, unwrap, type ApiClient, type ApiProblem } from "@drop/api";
import { remainingMs, serverNowMs } from "@drop/core-ts";
import {
  advancePhase,
  applyMessage,
  clearYou,
  emptyState,
  foldAhead,
  type DropEnd,
  type DropState,
} from "./drop-state";
import type { LiveCloseCause, LiveLogEntry } from "./diagnostics";
import { SOCKET_OPEN, type LiveSocket, type LiveSocketConstructor } from "./socket";
import { createTimeSync } from "./time-sync";
import { toView, type Connection, type LiveDrop, type Stopped } from "./view";
import type { ClientMessage, ServerMessage, Snapshot, You } from "./ws-types";

/** A log entry before the client stamps its time (F62). */
type Unstamped<E = LiveLogEntry> = E extends unknown ? Omit<E, "at"> : never;

/** A ticket request's outcome for the log (F62): the problem's HTTP status, or its code when there's none (`NETWORK`). */
function outcome(failure: unknown): number | string {
  const problem = toProblem(failure);
  return ("status" in problem && problem.status) || problem.code;
}

/** A pong this long after its ping is logged (F62, B30a: "pong round trips over 1 s"). */
const SLOW_PONG_MS = 1000;

/** `null` for a valid server message, else why not (`@drop/live/validate` makes one from the contract's schema). */
export type MessageValidator = (message: unknown) => string | null;

/**
 * A drop's start or status as the server just said it (F71; drop-backend's 0.13.38: "keep applying a socket event's own
 * fields", the WS schema's "apply every one"): what a copy of the drop kept elsewhere should take. Only these: an event's
 * `deadlineAt` moves with every bid and a close's winner shows nowhere from the drop's read (reviews C3, S3).
 */
export interface DropFacts {
  readonly status?: Snapshot["status"];
  readonly startAt?: string;
  readonly postponedFromStartAt?: string | null;
}

/**
 * The facts a lifecycle message carries (F66b item 9; F71), or null for any other message. A close goes straight to
 * AWARDED or NO_WINNER (the contract; CLOSED is reserved); a postpone always carries its new start and the first one
 * (0.13.34: the funding gate's postpone without them is no longer sent; F12i contract N1).
 */
function lifecycleFacts(message: ServerMessage): DropFacts | null {
  switch (message.type) {
    case "started":
    case "resumed":
      return { status: "LIVE" };
    case "paused":
      return { status: "PAUSED" };
    case "closed":
      return { status: message.winnerHandle === null ? "NO_WINNER" : "AWARDED" };
    case "cancelled":
      return { status: "CANCELLED" };
    case "postponed":
      return { startAt: message.startAt, postponedFromStartAt: message.postponedFromStartAt };
    default:
      return null;
  }
}

/** The facts a room's snapshot or a lobby shows (L5): a snapshot's status and start, a lobby's status. */
function heldFacts(state: DropState): DropFacts {
  const { snapshot, lobby } = state;
  if (snapshot) return { status: snapshot.status, startAt: snapshot.startAt };
  return lobby ? { status: lobby.status } : {};
}

/** The client's timings (ms). */
export const LIVE_TIMING = {
  /**
   * Time sync and the sign of life a quiet drop needs (005: the server sends no heartbeat): every 2 s while the page
   * is visible and a followed drop is LIVE or PAUSED (0.13.0: `live.minPingIntervalMs`), every 5 s otherwise.
   */
  pingActiveMs: 2000,
  pingIdleMs: 5000,
  /** This many pings in a row without a pong: the socket is dead and replaced (0.13.0's ping rule, request 005). */
  pongsMissedDead: 2,
  /** No message for this long → `stale` (TDD §9: the bid button goes `off`). */
  staleAfterMs: 3000,
  /** No message at all on a socket for this long → it is closed and replaced. */
  replaceAfterMs: 6000,
  /** A `sub` unanswered for this long → the socket is replaced. */
  snapshotWaitMs: 5000,
  /**
   * `POST /live/ticket` unanswered for this long → abandoned as a network failure (a stalled 3G request). Time the
   * session spends on a token doesn't count (`waitForSession`, F05d).
   */
  ticketTimeoutMs: 10_000,
  /** ...but this long without session work in all: unrelated work can't keep a hung request alive (F05f). */
  ticketIdleTotalMs: 20_000,
  /** A socket still not open after this long → abandoned as a network failure (a stalled handshake). */
  openTimeoutMs: 6000,
  /** The backoff starts again at its first step only after a socket has lived this long past its snapshot. */
  healthyAfterMs: 3000,
  /** The phase timer re-checks at least this often (a far-off boundary can't overflow setTimeout). */
  phaseCheckMaxMs: 60_000,
  /** After the last listener leaves a drop, `unsub` waits this long (StrictMode remounts, waiting → live room). */
  lingerMs: 1000,
  /**
   * The last drop gone, an open socket stays this long (F76): the next screen (room → result → Home, another room)
   * follows on it with no ticket, and 10,000 players leaving a room at its close don't fetch tickets for Home's cards.
   */
  socketLingerMs: 60_000,
  /**
   * A page hidden this long closes its socket (F05b D5), unless a followed drop runs or starts soon (`hiddenHoldMs`).
   * Long enough for the top-up round trip; visible again after it → a new ticket, socket and `sub`.
   */
  hiddenCloseAfterMs: 30_000,
  /**
   * F76: hidden while a followed drop is LIVE or PAUSED or starts within `soonStartMs`, the socket stays this long from
   * the hide: a phone locks after about 30 s, and its player comes back at the moment that matters. Holding it costs the
   * server what a visible viewer costs; the server's protocol ping (every 20 s) keeps it open and closes a dead one.
   */
  hiddenHoldMs: 300_000,
  soonStartMs: 600_000,
  /**
   * F76: hidden this long, the drops' rooms and lobbies are `unsub`bed (no fan-out to a hidden page) and `sub`bed again on
   * return. Past the server's 1008 window (30 messages in 10 s) with 2 s for the network's jitter (reviews): a hide and a
   * return send at most one batch of each in it, and a glance away costs nothing.
   */
  parkAfterMs: 12_000,
  /** F76: visible again, a socket that sends nothing within this long is replaced (staging's pongs took up to 2.9 s). */
  returnCheckMs: 5000,
  /** Reconnect delays (spec: 0.5 → 8 s), then the last one again. */
  backoffMs: [500, 1000, 2000, 4000, 8000],
  /** Up to this fraction is added at random, so a gateway restart doesn't bring every socket back at once. */
  jitter: 0.2,
  /**
   * F76: after a failure the server caused (a 1011, 1012 or 1013 close, a ticket's 5xx or 429, a snapshot that never
   * came), a random share of these (full jitter), after any Retry-After: 10,000 sockets come back spread, not together.
   */
  serverBackoffMs: [1000, 2000, 4000, 8000, 16_000, 30_000],
} as const;

export interface LiveClientOptions {
  /** The app's API client: `POST /live/ticket` before every connection attempt (it needs a session, 0.13.0). */
  api: ApiClient;
  /**
   * Whether there is a session now (0.13.0, B21: no spectator tickets). Without one the client asks for no ticket and
   * its drops show `stopped: "noSession"`; it connects once there is one (`onSessionWork` wakes it). Absent: always.
   */
  hasSession?: () => boolean;
  /** Default: the global WebSocket. */
  WebSocket?: LiveSocketConstructor;
  /** Check every server message against the contract (tests; development in F05b): `@drop/live/validate`. */
  validate?: MessageValidator;
  /**
   * Each snapshot, after it is applied: the app refetches the user's own state (contract request 005). `you` is the
   * one held after it: one that arrived after the `sub` (the private channel can overtake the drop's), else null.
   */
  onSnapshot?: (dropId: string, snapshot: Snapshot, you: You | null) => void;
  /**
   * A drop ended: `closed` or `cancelled` applied, once per end (not again on a repeat). On a cancelled drop the money
   * moved and no `you` follows: refetch the user's state (contract 0.5.0). A postpone ends nothing (0.13.34).
   */
  onEnd?: (dropId: string, end: DropEnd) => void;
  /**
   * A followed drop's start or status changed, with what the server now says (F66b item 9; F71): a lifecycle message,
   * applied here or not (at least once: a repeat tells it again), or a resync's snapshot or lobby that shows other facts
   * than the channel held (an event missed while cut off, review L5). A copy of the drop the app keeps should take them.
   */
  onDropChanged?: (dropId: string, facts: DropFacts) => void;
  /**
   * A `POST /live/ticket` attempt that got an answer and no ticket (401, 403, 429, 5xx…), never a network failure.
   * The client keeps its backoff (and a `Retry-After`); the session layer owns what a refusal means (F05b D4).
   */
  onTicketError?: (problem: ApiProblem) => void;
  /** Jitter source in [0, 1). Default Math.random. */
  random?: () => number;
  /**
   * Also open `ws:` (not only `wss:`) ticket URLs on this machine — F05b's local fake server in mock mode and
   * development only. Off by default: a production client sends its ticket over TLS only.
   */
  allowLoopbackWs?: boolean;
  /**
   * The app's work on a token (a sign-in, a refresh), or null when there is none. A ticket request can sit inside it,
   * before it is sent or between a 401 and its re-send, so the client waits for this and then gives the request a
   * fresh `ticketTimeoutMs` (`ticketIdleTotalMs` in all): a slow token isn't a dead network. It must always settle
   * (F05d).
   */
  waitForSession?: () => Promise<unknown> | null;
  /**
   * Calls `began` whenever `waitForSession` has new work, and returns the unsubscribe: the ticket's timeout stops then,
   * however short the work (F05f L1). Without it, work is seen at the attempt's start and when the timeout fires.
   */
  onSessionWork?: (began: () => void) => () => void;
  /**
   * F62: the opt-in log (`diagnostics.ts`, staging's B30a): each socket's open and close with its cause, each ticket's
   * outcome, pongs over 1 s, visibility and network. Off (undefined): each site costs one check.
   */
  log?: (entry: LiveLogEntry) => void;
}

export interface FollowOptions {
  /**
   * The drop is SCHEDULED and the user isn't registered (from REST): the server sends that `sub` its lifecycle
   * messages only and never a snapshot (0.13.0), so no snapshot wait is armed for it (else it would replace the socket
   * every 5 s) and the socket is judged by its pongs. Any follower without it turns the channel back into a room sub.
   */
  lifecycleOnly?: boolean;
}

export interface LiveClient {
  /**
   * Follow a drop: the first listener opens its channel (and the socket). Returns the unsubscribe. On a closed client
   * it opens nothing (F05c).
   */
  subscribe(dropId: string, listener: () => void, options?: FollowOptions): () => void;
  /** The drop's current view: the same object until something changes. */
  view(dropId: string): LiveDrop;
  /**
   * Ask for the drop's state again — a fresh snapshot and, for a registered user, their `you`: one more `sub` on the
   * open socket, as after a gap. For a user who joined while the channel was a spectator's (contract: "After joining
   * while watching, send sub again to get yours"; F07a). Nothing when the drop isn't followed, its `sub` is still
   * waiting, the server doesn't know it, no socket is open (the next one subscribes every followed drop anyway) or the
   * client is closed. The caller bounds how often it asks: every `sub` counts toward the server's 1008 limit.
   */
  resync(dropId: string): void;
  /**
   * Close the socket and every channel now, abort a ticket request in flight, and stay closed: following again takes
   * a new client (F05c; the mini-app makes one on every hand-over). Followers aren't told, and `view` turns idle:
   * provide the replacement client in the same task as closing this one.
   */
  close(): void;
}

interface Channel {
  readonly dropId: string;
  state: DropState;
  view: LiveDrop;
  readonly listeners: Set<() => void>;
  /** A `sub` was sent and its snapshot hasn't come: drop events are ignored (they are in it). */
  awaiting: boolean;
  /**
   * `resync()` was asked while a `sub` awaited: that answer can predate the ask (a top-up credited meanwhile), so one
   * more `sub` goes once its snapshot is in. Any `sub` sent after the ask answers it (F06c B2, F07b review L2).
   */
  resyncAgain: boolean;
  /** The socket generation the latest snapshot came on (-1: none). Frames on it are this drop's sign of life. */
  syncedOn: number;
  /** No sign of life for `staleAfterMs`. */
  quiet: boolean;
  /** The server answered its `sub` with NOT_FOUND: never subscribed again (F05g R2). */
  notFound: boolean;
  /** Followed lifecycle-only (`FollowOptions`): its `sub` gets no answer, so nothing waits for one. */
  lifecycleOnly: boolean;
  /** The listeners that want the room (no `lifecycleOnly`): the channel is lifecycle-only while there are none. */
  readonly roomListeners: Set<() => void>;
  /** `unsub`bed while the page is hidden (F76): its messages are ignored, it reads stale, the return `sub`s it again. */
  parked?: boolean;
  /** F76's log: its stale stretch was logged, so its end is too. */
  staleLogged?: boolean;
  staleTimer?: ReturnType<typeof setTimeout>;
  snapshotTimer?: ReturnType<typeof setTimeout>;
  lingerTimer?: ReturnType<typeof setTimeout>;
  phaseTimer?: ReturnType<typeof setTimeout>;
  phaseTimerFor?: string | null;
}

const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]"]);

/** The ticket's socket URL with the ticket in it: `wss:` only, or `ws:` on this machine when allowed. */
function socketUrl(
  ticket: { ticket: string; url: string },
  allowLoopbackWs: boolean,
): string | null {
  let url: URL;
  try {
    url = new URL(ticket.url);
  } catch {
    return null;
  }
  const allowed =
    url.protocol === "wss:" ||
    (allowLoopbackWs && url.protocol === "ws:" && LOOPBACK.has(url.hostname));
  if (!allowed) return null;
  url.searchParams.set("ticket", ticket.ticket);
  return url.toString();
}

export function createLiveClient({
  api,
  hasSession,
  WebSocket: Socket = globalThis.WebSocket,
  validate,
  onSnapshot,
  onEnd,
  onDropChanged,
  onTicketError,
  random = Math.random,
  allowLoopbackWs = false,
  waitForSession,
  onSessionWork,
  log,
}: LiveClientOptions): LiveClient {
  const sync = createTimeSync();
  /** F62: the log's entry, stamped now; undefined while off, so `note?.(…)` doesn't even build its argument. */
  const note = log
    ? (entry: Unstamped) => {
        try {
          log({ at: Date.now(), ...entry } as LiveLogEntry);
        } catch {
          // A log that throws must never stop a close, a retry or a hide's timer (review L2).
        }
      }
    : undefined;
  const channels = new Map<string, Channel>();
  const idle = new Map<string, LiveDrop>();

  let socket: LiveSocket | null = null;
  /** Bumped for every attempt; a socket's handlers act only while theirs is current. */
  let generation = 0;
  let open = false;
  /** The generation of the attempt fetching a ticket, if any; one that a teardown outdated doesn't block a new one. */
  let attemptGen: number | null = null;
  /** When the current socket delivered its first snapshot (null: none yet). */
  let syncedAt: number | null = null;
  /** The last attempt failed before a socket opened: on the network (G3 / C10 until data is fresh). */
  let networkFailed = false;
  let attempt = 0;
  let pingTimer: ReturnType<typeof setTimeout> | undefined;
  /** Pings sent on this socket since its last pong. */
  let unanswered = 0;
  /** When the last ping went (Date.now), and the cadence the next one was scheduled at. */
  let lastPingAt = 0;
  /** When this socket opened (F62: how long it lived). */
  let openedAt = 0;
  let pingCadenceMs: number = LIVE_TIMING.pingIdleMs;
  /** No session at the last attempt: nothing connects until there is one (0.13.0). */
  let noSession = false;
  /** While `noSession`: the unsubscribe of the watch on the session's work. */
  let sessionWatch: (() => void) | undefined;
  let replaceTimer: ReturnType<typeof setTimeout> | undefined;
  let reconnectTimer: ReturnType<typeof setTimeout> | undefined;
  let hiddenTimer: ReturnType<typeof setTimeout> | undefined;
  /** F76: the park's timer during a hide; `parking` once it fired (rooms are unsubscribed until the return). */
  let parkTimer: ReturnType<typeof setTimeout> | undefined;
  let parking = false;
  /** F76: when the page hid (Date.now: a frozen WebView's overdue timer sees the real time away); 0 while visible. */
  let hiddenAt = 0;
  /** F76: the socket kept after its last drop went (`socketLingerMs`). */
  let doneTimer: ReturnType<typeof setTimeout> | undefined;
  /** F76's log: when the last ping went on the monotonic clock (round trips, not the wall clock). */
  let lastPingPerf = 0;
  /** The server asked us to wait (`Retry-After`) until then: no attempt before it, whatever the trigger. */
  let notBefore = 0;
  let watchingWindow = false;
  /** The ticket request in flight, aborted when its attempt is torn down (F05c). */
  let ticketAbort: AbortController | null = null;
  /** `close()` was called: nothing opens again (F05c). */
  let closed = false;
  /**
   * The server closed this connection with 4409 (the user's oldest of too many): no ticket, socket or retry again,
   * on any trigger (the contract: don't reconnect automatically). The app makes a new client to follow again (F05g).
   */
  let replaced = false;

  const deviceOffline = () =>
    typeof navigator !== "undefined" && (navigator as { onLine?: boolean }).onLine === false;
  const pageHidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";
  const attempting = () => attemptGen !== null && attemptGen === generation;

  function connectionOf(channel: Channel): Connection {
    // Something to show: the room, the lobby, or (lifecycle-only) a synced socket, with the server's clock known.
    const held =
      channel.state.snapshot !== null ||
      channel.state.lobby !== null ||
      (channel.lifecycleOnly && channel.syncedOn === generation);
    const shown = held && sync.offsetMs !== null;
    if (shown && !channel.quiet) return "live";
    if (deviceOffline()) return "offline";
    if (shown) return "stale";
    return networkFailed ? "offline" : "connecting";
  }

  const stoppedOf = (channel: Channel): Stopped =>
    channel.notFound ? "notFound" : replaced ? "replaced" : noSession ? "noSession" : null;

  function refresh(channel: Channel) {
    const connection = connectionOf(channel);
    const stopped = stoppedOf(channel);
    const { view } = channel;
    const same =
      view.connection === connection &&
      view.stopped === stopped &&
      view.serverOffsetMs === sync.offsetMs &&
      view.snapshot === channel.state.snapshot &&
      view.you === channel.state.you &&
      view.phaseSoon === channel.state.phaseSoon &&
      view.pause === channel.state.pause &&
      view.end === channel.state.end &&
      view.lobby === channel.state.lobby &&
      view.moved === channel.state.moved;
    if (same) return;
    channel.view = toView(channel.state, connection, sync.offsetMs, channel.view, stopped);
    for (const listener of [...channel.listeners]) {
      if (closed) return; // an earlier listener closed the client: the others aren't called (F05c)
      listener();
    }
  }

  const refreshAll = () => channels.forEach(refresh);

  function send(message: ClientMessage) {
    if (socket === null || !open || socket.readyState !== SOCKET_OPEN) return;
    try {
      socket.send(JSON.stringify(message));
    } catch {
      // The socket is going away; its close handler reconnects.
    }
  }

  /**
   * The timers that judge a quiet socket stretch with the ping cadence (review L1, L2): at 2 s they are TDD §9's 3 s
   * stale and the 6 s replace; at the idle 5 s the next pong is 3 s later, so they are 3 s longer.
   */
  const cadenceSlackMs = () => pingCadenceMs - LIVE_TIMING.pingActiveMs;

  function heard(channel: Channel) {
    // F76's log: the end of a stale stretch it logged (the log's chunk times it).
    if (channel.staleLogged) note?.({ kind: "stale-end", dropId: channel.dropId });
    channel.quiet = channel.staleLogged = false;
    armStale(channel);
  }
  /** F76's log: the drop went stale with the page in view (hidden, nobody sees it, and a parked room is stale). */
  function staleNow(channel: Channel) {
    if (!note) return;
    channel.staleLogged = true;
    note({ kind: "stale", dropId: channel.dropId });
  }
  /** The drop goes `stale` if nothing is heard within the stale window at the cadence that holds now. */
  function armStale(channel: Channel) {
    clearTimeout(channel.staleTimer);
    channel.staleTimer = setTimeout(() => {
      // Hidden, the silence is ours (no app ping, F76): the return judges it afresh (review L2).
      if (pageHidden()) return;
      channel.quiet = true;
      staleNow(channel);
      refresh(channel);
    }, LIVE_TIMING.staleAfterMs + cadenceSlackMs());
  }
  /**
   * The socket is replaced after `ms` without a frame (by default the cadence's), never while the page is hidden
   * (F76: nothing reconnects then, and the server's protocol ping closes a dead socket).
   */
  function armReplace(
    ms = LIVE_TIMING.replaceAfterMs + cadenceSlackMs(),
    cause: LiveCloseCause = "silent",
  ) {
    clearTimeout(replaceTimer);
    if (!pageHidden()) replaceTimer = setTimeout(() => replaceSocket(cause), ms);
  }
  /**
   * The cadence just quickened (the page is visible again, or a followed drop runs): the timers that judge a quiet
   * socket shrink to the 2 s cadence's from now, not at the next frame, so a socket that died unseen reads `stale` and
   * is replaced as soon as when visible (F57d scope 1; F66b review L1). Nothing is taken as a sign of life.
   */
  function tightenTimers() {
    if (!open) return;
    armReplace();
    for (const channel of channels.values()) {
      if (channel.syncedOn === generation && !channel.quiet) armStale(channel);
    }
  }

  /** Ask for a fresh snapshot (first `sub`, a gap, a new socket): the `you` held may be out of date. */
  function subscribeChannel(channel: Channel) {
    // Hidden past the park (F76): a room waits for the return; a lifecycle-only follow subscribes.
    if (parking && !channel.lifecycleOnly) return park(channel, channel.syncedOn === generation);
    channel.parked = false;
    if (channel.notFound) return; // the server doesn't know it: asking again only counts toward its 1008 (R2)
    channel.resyncAgain = false;
    channel.state = clearYou(channel.state);
    clearTimeout(channel.snapshotTimer);
    // Lifecycle-only (0.13.0): no answer comes, so none is awaited and its lifecycle messages apply as they arrive.
    // Synced on this socket from the `sub`: its frames (pongs too) are its sign of life (review Q1, L2).
    channel.awaiting = !channel.lifecycleOnly;
    if (channel.lifecycleOnly) {
      if (open) {
        channel.syncedOn = generation;
        heard(channel);
      }
    } else {
      // Hidden meanwhile: no replace (F76), it waits for the return's `sub` (review L3).
      channel.snapshotTimer = setTimeout(
        () => (pageHidden() ? park(channel, open) : replaceSocket("snapshot-wait")),
        LIVE_TIMING.snapshotWaitMs,
      );
    }
    send({ type: "sub", dropId: channel.dropId });
    refresh(channel);
  }

  function schedulePhase(channel: Channel) {
    if (closed) return; // a callback or listener closed the client mid-frame: nothing is armed again (F05c)
    const snapshot = channel.state.snapshot;
    const nextAt = snapshot?.status === "LIVE" ? snapshot.nextPhaseAt : null;
    if (nextAt === channel.phaseTimerFor && sync.offsetMs !== null) return;
    clearTimeout(channel.phaseTimer);
    channel.phaseTimerFor = nextAt;
    channel.phaseTimer = undefined;
    const offset = sync.offsetMs;
    const boundaryMs = nextAt == null ? NaN : Date.parse(nextAt);
    if (offset === null || Number.isNaN(boundaryMs)) return;
    // Both on the server's clock, through core-ts (CLAUDE.md rule 4).
    const clock = () => ({ clientNowMs: Date.now(), serverOffsetMs: sync.offsetMs ?? offset });
    const left = () => remainingMs({ deadlineMs: boundaryMs, ...clock() });
    const fire = () => {
      channel.phaseTimer = undefined;
      const ms = left();
      if (ms > 0) {
        // Not yet (the offset estimate moved, or the boundary is far off).
        channel.phaseTimer = setTimeout(fire, Math.min(ms, LIVE_TIMING.phaseCheckMaxMs));
        return;
      }
      const before = channel.state;
      channel.state = advancePhase(channel.state, serverNowMs(clock()));
      if (channel.state === before) return; // nothing to move to: wait for the server
      channel.phaseTimerFor = undefined;
      refresh(channel);
      schedulePhase(channel);
    };
    channel.phaseTimer = setTimeout(fire, Math.min(left(), LIVE_TIMING.phaseCheckMaxMs));
  }

  function onFrame(gen: number, data: unknown) {
    armReplace();
    // Any frame on the socket a drop is synced on is a sign of life for it — even one we can't use.
    for (const channel of channels.values()) if (channel.syncedOn === gen) heard(channel);
    handle(gen, data);
    // One publish per frame, for every drop it touched or woke (a view changes only if something in it did).
    refreshAll();
  }

  function handle(gen: number, data: unknown) {
    let message: ServerMessage;
    try {
      message = JSON.parse(String(data)) as ServerMessage;
    } catch {
      if (validate) console.error("[live] dropped a frame that isn't JSON");
      return;
    }
    const invalid = validate?.(message);
    if (invalid) {
      console.error(`[live] dropped a message the contract rejects — ${invalid}`);
      return;
    }

    if (message.type === "pong") {
      unanswered = 0;
      if (note) {
        // On the monotonic clock (F76): the last ping's, moved back to this pong's own ping by their wall-clock gap.
        const rttMs = Math.round(performance.now() - lastPingPerf + lastPingAt - message.t0);
        if (rttMs > SLOW_PONG_MS) note({ kind: "pong", rttMs });
      }
      const before = sync.offsetMs;
      sync.pong(message, Date.now());
      if (sync.offsetMs !== before) channels.forEach(schedulePhaseForce);
      return;
    }
    if (message.type === "error") return refused(message.code, message.dropId);
    const channel = channels.get(message.dropId);
    // Parked (F76): sent before its `unsub` arrived; the return's snapshot has it.
    if (!channel || channel.parked) return;
    // The drop's start or status changed, whatever its state here makes of it (a start outside the room shows nothing
    // new, but the drop is LIVE now): a copy kept elsewhere takes the message's facts (F66b item 9; F71). A repeat
    // tells it again.
    const facts = lifecycleFacts(message);
    if (facts) tell("onDropChanged", () => onDropChanged?.(channel.dropId, facts));
    // Resyncing: drop events are in the snapshot that answers the `sub` — but a newer bid's clock and leader show now.
    if (
      channel.awaiting &&
      message.type !== "snapshot" &&
      message.type !== "you" &&
      message.type !== "lobby"
    ) {
      if (message.type === "bid") {
        channel.state = foldAhead(channel.state, message);
        schedulePhase(channel);
      }
      return;
    }
    const before = channel.state;
    const { state, outcome } = applyMessage(channel.state, message);
    if (outcome === "gap") {
      if (message.type === "bid") channel.state = foldAhead(channel.state, message);
      subscribeChannel(channel);
      schedulePhase(channel);
      return;
    }
    channel.state = state;
    // A `lobby` answers a `sub` too (0.13.0: a LIVE or PAUSED drop the user hasn't joined), without a `you`.
    if (outcome === "applied" && (message.type === "snapshot" || message.type === "lobby")) {
      // A resync's snapshot or lobby that shows other facts than the channel held (an event missed while cut off, review
      // L5): a new status is told as an event's would be; a new start (both sides having one: a lobby has none, review
      // L1) only as a change, since a snapshot has no `postponedFromStartAt` (the screens' own re-read brings the move).
      // Both changed: the move first, then the status, so the status doesn't stamp the kept move again (F12i L2). A
      // channel's first one isn't a change.
      const held = heldFacts(state);
      const was = heldFacts(before);
      const moved =
        held.startAt !== undefined &&
        was.startAt !== undefined &&
        Date.parse(held.startAt) !== Date.parse(was.startAt);
      if (was.status !== undefined) {
        if (moved) tell("onDropChanged", () => onDropChanged?.(channel.dropId, {}));
        if (held.status !== was.status) {
          tell("onDropChanged", () => onDropChanged?.(channel.dropId, { status: held.status }));
        }
      }
      channel.awaiting = false;
      clearTimeout(channel.snapshotTimer);
      channel.syncedOn = gen;
      quickenPing(); // first: a running drop's stale and replace timers are the 2 s cadence's
      heard(channel);
      syncedAt ??= Date.now();
      networkFailed = false;
      if (message.type === "snapshot") {
        tell("onSnapshot", () => onSnapshot?.(channel.dropId, message, channel.state.you));
      }
      quickenPing();
      // A resync asked while this answer was on its way: ask again (the `you` that follows still applies).
      if (channel.resyncAgain && !closed) subscribeChannel(channel);
    }
    // `started`, `resumed`: the drop runs now.
    if (outcome === "applied") quickenPing();
    const end = channel.state.end;
    if (outcome === "applied" && end !== null && end.type !== before.end?.type) {
      tell("onEnd", () => onEnd?.(channel.dropId, end));
    }

    schedulePhase(channel);
  }

  /**
   * 0.6.0's `error`: a `sub` the server can't serve. NOT_FOUND: no such drop — stop asking (after 5 on one connection
   * the server closes it with 1008). TOO_MANY_SUBSCRIPTIONS: this connection follows too many drops; the mini-app
   * follows one or two, so it is logged, and the snapshot wait's new socket starts with none (F05g, out of scope).
   */
  function refused(code: string, dropId: string) {
    if (code !== "NOT_FOUND") {
      console.error(`[live] the server refused a sub: ${code}`);
      return;
    }
    const channel = channels.get(dropId);
    if (!channel) return;
    channel.notFound = true;
    channel.awaiting = false;
    clearTimeout(channel.snapshotTimer);
  }

  /** Call one of the app's callbacks; if it throws, log its name only, never what it carried. */
  function tell(name: string, call: () => void) {
    try {
      call();
    } catch (error) {
      console.error(
        `[live] ${name} failed (${error instanceof Error ? error.name : typeof error})`,
      );
    }
  }

  function schedulePhaseForce(channel: Channel) {
    channel.phaseTimerFor = undefined;
    schedulePhase(channel);
  }

  function teardownSocket() {
    const old = socket;
    socket = null;
    open = false;
    generation += 1; // the old socket's handlers stop acting
    // The attempt is outdated with its generation: a ticket it is still fetching would only be thrown away (a
    // single-use ticket and a round trip on 3G), or go out for the next identity after waiting for its token.
    ticketAbort?.abort();
    ticketAbort = null;
    clearTimeout(pingTimer);
    unanswered = 0;
    clearTimeout(replaceTimer);
    for (const channel of channels.values()) {
      channel.awaiting = false;
      clearTimeout(channel.snapshotTimer);
    }
    return old;
  }

  /** Close this socket ourselves, logged with why (F62). */
  function closeSocket(cause: LiveCloseCause, code: number, reason: string) {
    if (socket)
      note?.({ kind: "close", cause, code, reason, livedMs: open ? Date.now() - openedAt : null });
    const old = teardownSocket();
    try {
      old?.close(code, reason);
    } catch {
      // already closed
    }
  }

  /** The socket is quiet, unanswered or never opened (`cause`: the rule that fired): close it and connect again. */
  function replaceSocket(cause: LiveCloseCause, network = false) {
    closeSocket(cause, 4000, "replaced");
    retry(network, 0, cause === "snapshot-wait");
  }

  /** `server`: the server caused it (F76): full jitter on `serverBackoffMs`, after any Retry-After. */
  function retry(network: boolean, waitAtLeastMs = 0, server = false) {
    networkFailed = network;
    if (waitAtLeastMs > 0) notBefore = Date.now() + waitAtLeastMs;
    // Back to the first step only after a socket that worked for a while (not one that dies after its snapshot).
    if (syncedAt !== null && Date.now() - syncedAt >= LIVE_TIMING.healthyAfterMs) attempt = 0;
    syncedAt = null;
    refreshAll();
    if (channels.size === 0) return shutDown(); // the socket kept after its last drop went (F76)
    if (reconnectTimer !== undefined) return;
    // Hidden behind telebirr, or offline: no attempts (battery, data); `online` and `visibilitychange` retry at once.
    if (pageHidden() || deviceOffline()) return;
    const steps = server ? LIVE_TIMING.serverBackoffMs : LIVE_TIMING.backoffMs;
    const step = steps[Math.min(attempt, steps.length - 1)]!;
    const wait = Math.max(0, notBefore - Date.now());
    const base = Math.max(step, wait);
    attempt += 1;
    const delay = Math.floor(
      server ? wait + step * random() : base * (1 + LIVE_TIMING.jitter * random()),
    );
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined;
      // The page went behind telebirr meanwhile: no attempt (review L1); becoming visible retries at once.
      if (pageHidden()) return;
      void connect();
    }, delay);
  }

  async function connect() {
    if (replaced || attempting() || socket !== null || channels.size === 0) return;
    // 0.13.0 (B21): no ticket without a session. The session's next work (a sign-in) wakes the client.
    noSession = hasSession !== undefined && !hasSession();
    if (noSession) {
      watchForSession();
      refreshAll();
      return;
    }
    const gen = ++generation;
    attemptGen = gen;
    const abort = new AbortController();
    ticketAbort = abort;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let settled = false;
    // One timer, never sampled or counted in ticks (a frozen page would stretch it): it runs only while the session is
    // idle, and the idle time is measured, at most the timeout per stretch: a late timer's delay isn't the network's
    // (F05f).
    let idleSince: number | null = null;
    let idleTotalMs = 0;
    let waits = 0;
    const countIdle = () => {
      if (settled || abort.signal.aborted) return; // the attempt ended while the session worked
      idleSince = performance.now();
      const left = Math.max(0, LIVE_TIMING.ticketIdleTotalMs - idleTotalMs);
      timeout = setTimeout(
        () => {
          if (!pauseForWork()) abort.abort();
        },
        Math.min(LIVE_TIMING.ticketTimeoutMs, left),
      );
    };
    /** Session work: stop the timer until it ends, the latest if several. False: the session is idle. */
    const pauseForWork = () => {
      const work = waitForSession?.();
      if (!work) return false;
      clearTimeout(timeout);
      if (idleSince !== null) {
        idleTotalMs += Math.min(performance.now() - idleSince, LIVE_TIMING.ticketTimeoutMs);
      }
      idleSince = null;
      const wait = ++waits;
      const resume = () => {
        if (wait === waits) countIdle();
      };
      void work.then(resume, resume);
      return true;
    };
    const unwatch = onSessionWork?.(pauseForWork);
    if (!pauseForWork()) countIdle();
    // An abort doesn't end a wait for the token, so `finally` may come much later: timer and listener go with it.
    abort.signal.addEventListener("abort", () => {
      clearTimeout(timeout);
      unwatch?.();
    });
    let ticket: { ticket: string; url: string } | null = null;
    let failure: unknown;
    try {
      ticket = await unwrap(api.POST("/live/ticket", { signal: abort.signal }));
    } catch (error) {
      failure = error;
    } finally {
      settled = true;
      clearTimeout(timeout);
      unwatch?.();
      if (attemptGen === gen) attemptGen = null;
      if (ticketAbort === abort) ticketAbort = null;
    }
    // Our own abort isn't a network failure (reviews L3, Q3): torn down meanwhile, or the attempt's own timeout.
    note?.({
      kind: "ticket",
      status: ticket
        ? 200
        : gen !== generation
          ? "ABORTED"
          : abort.signal.aborted
            ? "TIMEOUT"
            : outcome(failure),
    });
    // Torn down meanwhile: a follower who came back since has started its own attempt (`attempting()` is per
    // generation), so this one just ends.
    if (gen !== generation) return;
    if (ticket === null) {
      const problem = toProblem(failure);
      // The session settled signed out while the ticket waited for it (0.13.0: a 401): wait for a session, no backoff.
      if (hasSession !== undefined && !hasSession()) {
        noSession = true;
        watchForSession();
        refreshAll();
        return;
      }
      if (problem.code !== "NETWORK") tell("onTicketError", () => onTicketError?.(problem));
      // A busy 503 (or a 429) says when to come back: never sooner (the contract's Retry-After). A 5xx or a 429 is the
      // server's own trouble (F76).
      const retryAfterS = "retryAfterS" in problem ? (problem.retryAfterS ?? 0) : 0;
      const status = ("status" in problem && problem.status) || 0;
      retry(problem.code === "NETWORK", retryAfterS * 1000, status >= 500 || status === 429);
      return;
    }
    if (channels.size === 0) return;
    const url = socketUrl(ticket, allowLoopbackWs);
    if (url === null) {
      console.error("[live] refused a ticket whose url isn't wss:");
      retry(false);
      return;
    }
    let next: LiveSocket;
    try {
      next = new Socket(url);
    } catch {
      retry(true);
      return;
    }
    // Until it opens, the replace timer is the open timeout.
    replaceTimer = setTimeout(() => replaceSocket("open-timeout", true), LIVE_TIMING.openTimeoutMs);
    socket = next;
    next.onopen = () => {
      if (gen !== generation) return;
      open = true;
      openedAt = Date.now();
      note?.({ kind: "open" });
      // However it opened while hidden, the same rules as a hide (a backstop for review L1).
      if (pageHidden()) hide();
      networkFailed = false;
      armReplace();
      ping();
      channels.forEach(subscribeChannel);
    };
    next.onmessage = (event) => {
      if (gen === generation) onFrame(gen, event.data);
    };
    next.onerror = () => {
      // The close event follows; it decides.
    };
    next.onclose = (event) => {
      if (gen !== generation) return;
      const wasOpen = open;
      note?.({
        kind: "close",
        cause: "server-close",
        code: event.code,
        reason: event.reason,
        livedMs: wasOpen ? Date.now() - openedAt : null,
      });
      teardownSocket();
      // 4409: the same user has more than 5 connections on one server and this, their oldest, was closed (R3).
      if (event.code === 4409) replaced = true;
      // 1011 (server error), 1012 (restart), 1013 (try again later): the server's own trouble (F76).
      retry(!wasOpen, 0, event.code >= 1011 && event.code <= 1013);
    };
  }

  /** No session: when the session next works (a sign-in) and then has one, connect at once. */
  function watchForSession() {
    if (sessionWatch !== undefined || onSessionWork === undefined) return;
    sessionWatch = onSessionWork(() => {
      void Promise.resolve(waitForSession?.() ?? undefined)
        .catch(() => undefined)
        .then(() => {
          if (closed || !hasSession?.()) return;
          sessionWatch?.();
          sessionWatch = undefined;
          noSession = false;
          retryNow();
        });
    });
  }

  /** Turn a channel into a room sub or a lifecycle-only one; a change on an open socket takes effect at once. */
  function setLifecycleOnly(channel: Channel, lifecycleOnly: boolean) {
    if (channel.lifecycleOnly === lifecycleOnly) return;
    channel.lifecycleOnly = lifecycleOnly;
    // The next socket (or the return, parked) subscribes it as it is then.
    if (!open || channel.parked) return;
    if (!lifecycleOnly) {
      subscribeChannel(channel);
      return;
    }
    // No answer will come: stop waiting for one, and judge it by its socket's frames from now.
    channel.awaiting = false;
    clearTimeout(channel.snapshotTimer);
    channel.syncedOn = generation;
    heard(channel);
    refresh(channel);
  }

  /** A followed drop is running (LIVE or PAUSED, from the room or the lobby): pings go every 2 s, else 5 s. */
  const running = (channel: Channel) => {
    if (channel.state.end !== null) return false; // ended outside the room: the lobby's status stays LIVE (L4)
    const status = channel.state.snapshot?.status ?? channel.state.lobby?.status;
    return status === "LIVE" || status === "PAUSED";
  };
  const pingEveryMs = () =>
    !pageHidden() && [...channels.values()].some(running)
      ? LIVE_TIMING.pingActiveMs
      : LIVE_TIMING.pingIdleMs;
  /**
   * F76: a followed drop runs, or a waiting room's start (its snapshot's, on the server's clock) is within `soonStartMs`.
   * A lifecycle-only follow carries no start: the players who matter at a start are in it, with a snapshot.
   */
  const hot = (channel: Channel) => {
    const { snapshot } = channel.state;
    return (
      running(channel) ||
      (snapshot?.status === "SCHEDULED" &&
        remainingMs({
          deadlineMs: Date.parse(snapshot.startAt) || 0,
          clientNowMs: Date.now(),
          serverOffsetMs: sync.offsetMs ?? 0,
        }) < LIVE_TIMING.soonStartMs)
    );
  };

  /**
   * One ping, then the next at the cadence that holds then. `pongsMissedDead` pings in a row without a pong: the
   * socket is dead (0.13.0's rule; a lifecycle-only sub has nothing else to judge it by). None while hidden (F76: the
   * server's protocol ping keeps the line; the return pings at once).
   */
  function ping() {
    clearTimeout(pingTimer);
    if (!open || pageHidden()) return;
    if (unanswered >= LIVE_TIMING.pongsMissedDead) return replaceSocket("pongs-missed");
    unanswered += 1;
    lastPingAt = Date.now();
    lastPingPerf = performance.now();
    send({ type: "ping", t0: sync.ping(lastPingAt) });
    pingCadenceMs = pingEveryMs();
    pingTimer = setTimeout(ping, pingCadenceMs);
  }

  /** A drop started running: bring the next ping forward to the 2 s cadence. */
  function quickenPing() {
    if (!open || pingCadenceMs === LIVE_TIMING.pingActiveMs) return;
    if (pingEveryMs() === LIVE_TIMING.pingActiveMs) pingSoon();
  }
  /**
   * The next ping 2 s after the last one, or now if that's past (never two within 2 s: a glance back right after one
   * waits for its time, for the 1008 window, F76), at the cadence that holds now; a quicker one tightens the timers.
   */
  function pingSoon() {
    clearTimeout(pingTimer);
    const before = pingCadenceMs;
    pingCadenceMs = pingEveryMs();
    pingTimer = setTimeout(ping, lastPingAt + LIVE_TIMING.pingActiveMs - Date.now());
    if (pingCadenceMs < before) tightenTimers();
  }

  /** Back online, or the page is visible again: don't wait out the backoff. */
  function retryNow() {
    refreshAll();
    // `online` while hidden (a 3G flap behind telebirr) waits for the page to come back (review L1).
    if (socket !== null || attempting() || channels.size === 0 || pageHidden()) return;
    clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
    attempt = 0;
    connectWhenAllowed();
  }
  /** Connect now — or when the server said (Retry-After): not before then, but not a backoff step later either. */
  function connectWhenAllowed() {
    const wait = notBefore - Date.now();
    if (wait <= 0) return void connect();
    reconnectTimer = setTimeout(() => {
      reconnectTimer = undefined;
      if (pageHidden()) return;
      void connect();
    }, wait);
  }
  /**
   * Hidden for `hiddenCloseAfterMs`: let the socket go, unless a followed drop is `hot` (then at `hiddenHoldMs` from the
   * hide); nothing retries while hidden (`retry`). No drop left: the kept socket goes now.
   */
  function sleep() {
    hiddenTimer = undefined;
    if (!pageHidden()) return;
    if (channels.size === 0) return shutDown();
    const awayMs = Date.now() - hiddenAt;
    if (awayMs < LIVE_TIMING.hiddenHoldMs && [...channels.values()].some(hot)) {
      hiddenTimer = setTimeout(sleep, LIVE_TIMING.hiddenHoldMs - awayMs);
      return;
    }
    clearTimeout(reconnectTimer);
    reconnectTimer = undefined;
    closeSocket("hidden", 1000, "hidden");
    retry(false);
  }
  /** The page is hidden (F76): the hold's and the park's timers, once per hide; no app ping and no replace meanwhile. */
  function hide() {
    hiddenAt ||= Date.now();
    hiddenTimer ??= setTimeout(sleep, LIVE_TIMING.hiddenCloseAfterMs);
    if (!parking) parkTimer ??= setTimeout(parkAll, LIVE_TIMING.parkAfterMs);
    clearTimeout(pingTimer);
    // Not open yet: it is the open timeout, which still abandons a hung handshake.
    if (open) clearTimeout(replaceTimer);
  }
  /** Hidden `parkAfterMs`: every room and lobby is `unsub`bed until the return (no fan-out to a hidden page). */
  function parkAll() {
    parkTimer = undefined;
    if (!pageHidden()) return;
    parking = true;
    for (const channel of channels.values()) park(channel, open && !channel.notFound);
  }
  /**
   * `unsub` (when `subscribed` on this socket) and wait for the return: no event applies, it reads stale (no frame is
   * its sign of life). A lifecycle-only follow stays: it gets only lifecycle messages, so nothing is saved or missed.
   */
  function park(channel: Channel, subscribed: boolean) {
    if (channel.lifecycleOnly || channel.parked) return;
    if (subscribed) send({ type: "unsub", dropId: channel.dropId });
    channel.parked = true;
    channel.awaiting = false;
    channel.syncedOn = -1;
    channel.quiet = true;
    clearTimeout(channel.snapshotTimer);
    clearTimeout(channel.staleTimer);
    refresh(channel);
  }
  const onVisibility = () => {
    note?.({ kind: document.visibilityState });
    clearTimeout(hiddenTimer);
    clearTimeout(parkTimer);
    hiddenTimer = parkTimer = undefined;
    hiddenAt = 0;
    if (document.visibilityState !== "visible") return hide();
    parking = false;
    if (open) {
      // A socket held in the background: a ping now (`pingSoon`), and a frame within `returnCheckMs` or it is replaced
      // (armed before the `sub`s, so at the same instant it goes first); then the parked drops `sub` again.
      pingSoon();
      tightenTimers(); // the stale timers from now: a socket that died while hidden reads stale within 3 s
      armReplace(LIVE_TIMING.returnCheckMs, "return");
      // After this event's other handlers: a screen's own `resync` on return (the room's outbid while away, F36) finds
      // its drop still parked and is answered by this `sub`, not one more. Only on this socket: one closed meanwhile (a
      // close that lands with the thaw) leaves them to the next socket's own `sub`s (review Q1).
      const gen = generation;
      setTimeout(() => {
        if (gen !== generation || !open) return;
        for (const channel of channels.values()) {
          if (!channel.parked || pageHidden()) continue;
          staleNow(channel);
          subscribeChannel(channel);
        }
      });
    }
    retryNow();
  };
  // F62: the network's changes are logged; they close nothing here.
  const onOnline = () => {
    note?.({ kind: "online" });
    retryNow();
  };
  const onOffline = () => {
    note?.({ kind: "offline" });
    refreshAll();
  };

  function watchWindow(on: boolean) {
    if (typeof window === "undefined" || watchingWindow === on) return;
    watchingWindow = on;
    const method = on ? "addEventListener" : "removeEventListener";
    window[method]("online", onOnline);
    window[method]("offline", onOffline);
    document[method]("visibilitychange", onVisibility);
  }

  function idleView(dropId: string): LiveDrop {
    let view = idle.get(dropId);
    if (!view) {
      view = toView(emptyState(dropId), "connecting", null);
      idle.set(dropId, view);
    }
    return view;
  }

  function release(channel: Channel) {
    // A late unsubscribe of a channel that was released and made again must not take the new one down.
    if (channel.listeners.size > 0 || channels.get(channel.dropId) !== channel) return;
    channels.delete(channel.dropId);
    for (const timer of [channel.staleTimer, channel.snapshotTimer, channel.phaseTimer]) {
      clearTimeout(timer);
    }
    send({ type: "unsub", dropId: channel.dropId });
    if (channels.size !== 0) return;
    // No drop left (F76): an open socket stays `socketLingerMs` for the next screen; anything else goes now.
    clearTimeout(doneTimer);
    if (open && !closed) doneTimer = setTimeout(shutDown, LIVE_TIMING.socketLingerMs);
    else shutDown();
  }

  function shutDown() {
    closeSocket("done", 1000, "done");
    for (const timer of [reconnectTimer, hiddenTimer, parkTimer, doneTimer]) clearTimeout(timer);
    reconnectTimer = hiddenTimer = parkTimer = undefined;
    parking = false;
    attempt = 0;
    // `notBefore` stays: the server's Retry-After holds for the next follower too (review L3).
    syncedAt = null;
    networkFailed = false;
    watchWindow(false);
  }

  return {
    subscribe(dropId, listener, options = {}) {
      // A closed client stays closed (a subscribe from an effect committed before the rebuild, say): nothing opens.
      if (closed) return () => {};
      let channel = channels.get(dropId);
      if (!channel) {
        channel = {
          dropId,
          state: emptyState(dropId),
          view: idleView(dropId),
          listeners: new Set(),
          awaiting: false,
          resyncAgain: false,
          syncedOn: -1,
          quiet: true,
          notFound: false,
          lifecycleOnly: options.lifecycleOnly === true,
          roomListeners: new Set(),
        };
        channels.set(dropId, channel);
        idle.delete(dropId); // the channel holds that view now
        clearTimeout(doneTimer); // the kept socket serves it (F76)
        watchWindow(true);
        // Followed while already hidden (e.g. a hand-off back from telebirr): the same rules as a hide.
        if (pageHidden()) hide();
        if (replaced)
          refresh(channel); // 4409: it shows why nothing connects (R3)
        else if (open) subscribeChannel(channel);
        else if (reconnectTimer === undefined) connectWhenAllowed(); // else the backoff's attempt subscribes it
      }
      const current = channel;
      clearTimeout(current.lingerTimer);
      current.listeners.add(listener);
      if (options.lifecycleOnly !== true) current.roomListeners.add(listener);
      // Room or lifecycle-only follows its listeners: a room listener (the user joined) asks for the room now; the
      // last one gone (REST now says not joined, a lingering room channel) turns it lifecycle-only (F23a).
      setLifecycleOnly(current, current.roomListeners.size === 0);
      return () => {
        current.roomListeners.delete(listener);
        if (!current.listeners.delete(listener)) return; // idempotent
        if (current.listeners.size > 0) {
          setLifecycleOnly(current, current.roomListeners.size === 0);
          return;
        }
        clearTimeout(current.lingerTimer);
        current.lingerTimer = setTimeout(() => release(current), LIVE_TIMING.lingerMs);
      };
    },
    view(dropId) {
      return channels.get(dropId)?.view ?? idleView(dropId);
    },
    resync(dropId) {
      const channel = channels.get(dropId);
      // Not open: the socket's own `sub` will ask, after this; parked: the return's (F76).
      if (closed || !open || !channel || channel.parked) return;
      if (channel.awaiting) channel.resyncAgain = true;
      else subscribeChannel(channel);
    },
    close() {
      closed = true;
      sessionWatch?.();
      sessionWatch = undefined;
      for (const channel of [...channels.values()]) {
        clearTimeout(channel.lingerTimer);
        channel.listeners.clear();
        release(channel);
      }
      shutDown();
    },
  };
}
