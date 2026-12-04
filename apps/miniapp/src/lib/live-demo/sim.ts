// The simulated drop (F06g, F06h): one drop that runs by itself in `pnpm dev`, as one server would, from "Run a drop"
// to its result. It is the drop's only owner (F06h plan): every step — the schedule, the user's join, the start, each
// bid, the close — is written to the browser mock and sent to the fake live server together, in a server's order. The
// browser mock stays the authority for the user's own writes (the join's and bids' 201/409, the wallet); the driver
// keeps the mock in step with everything it sends (alignMock, closeDrop) and the fake live server only carries the
// messages (its control API's reset, reply and push). Mock-only, beside the demo panel: never in a live build
// (DEMO_MARKER in panel.tsx).
import { FIXTURE_IDS, mockHash, type MockDb } from "@drop/api/mocks";
import type { MockControls } from "@drop/api/mocks/browser";
import { newDeadline, nextPhaseAt, phaseIndex, resetSeconds } from "@drop/core-ts";
import type {
  Bid,
  Closed,
  DropMessage,
  Lobby,
  LobbyTick,
  Phase,
  PhaseSoon,
  Registered,
  Snapshot,
  Started,
  You,
} from "@drop/live";
import { SAMPLE_PHASES } from "@drop/live/testing";
import { alignMock } from "./align";
import type { FakeLiveControl } from "./demo";

export type SimSpeed = "fast" | "real";
export type SimStage = "scheduled" | "live" | "closed";

/** The drop "Run a drop" plays (F06h plan G2): the Galaxy A17 fixture the panel, the e2e and the fake server use. */
export const SIM_DROP = FIXTURE_IDS.galaxy;

/**
 * Fast: a drop of about 1½–2 minutes (plan G2) in the contract's five phases (B26; F25b): resets never increasing and
 * at least 10 s, the last a LAST at 0:10, each with its kind (0.13.28: WARMUP, HEATING, HOT, FINAL, LAST). Real: the
 * stories' phases.
 */
export const SIM_PHASES: Record<SimSpeed, readonly Phase[]> = {
  fast: [
    { fromS: 0, resetS: 20, kind: "WARMUP" },
    { fromS: 30, resetS: 15, kind: "HEATING" },
    { fromS: 60, resetS: 12, kind: "HOT" },
    { fromS: 80, resetS: 10, kind: "FINAL" },
    { fromS: 95, resetS: 10, kind: "LAST" },
  ],
  real: SAMPLE_PHASES,
};
/** From "Run a drop" to the start (F06h plan D2): time to find it on Home, join it and wait in the waiting room. */
export const SIM_LEAD_S: Record<SimSpeed, number> = { fast: 45, real: 120 };
/**
 * e2e only (F66b item 8; `sessionStorage["drop.mocks.sim.short"]`): the fast drop's rules — five phases with their kinds,
 * resets never increasing and at least 10 s, the last a LAST at 0:10 — 10 s apart, after a 30 s lead: the acceptance
 * journey walks every phase in about 70 s, not 140 s of a loaded Mac's real time.
 */
export const SIM_SHORT = {
  phases: [
    { fromS: 0, resetS: 10, kind: "WARMUP" },
    { fromS: 10, resetS: 10, kind: "HEATING" },
    { fromS: 20, resetS: 10, kind: "HOT" },
    { fromS: 30, resetS: 10, kind: "FINAL" },
    { fromS: 40, resetS: 10, kind: "LAST" },
  ] as readonly Phase[],
  leadS: 30,
  soonS: 5,
};
/**
 * How long before a phase starts its `phase.soon` goes out. The contract says 60 s; the fast drop's phases are 20–30 s
 * apart, so it announces 10 s ahead (a dev-only difference, review C3: nothing may rely on it).
 */
const SOON_S: Record<SimSpeed, number> = { fast: 10, real: 60 };
/** Joining opens this long before the start, as in the fixtures (0.3.0 `registrationOpensAt`). */
const JOIN_OPENS_BEFORE_MS = 2 * 24 * 3600 * 1000;
/** The demo rooms' other bidders. */
export const SIM_BOTS = ["Meron_19", "Abel_77", "Hana_8"] as const;
/** How often the driver looks at the mock for the user's new join or bid (plan D2). */
export const SIM_WATCH_MS = 100;
/** In the final phase, each bot answer is skipped with this chance more than the last (plan G2). */
const FADE_STEP = 0.25;

export interface SimState {
  /** Scheduled or live, with timers running (false once closed or stopped). */
  running: boolean;
  speed: SimSpeed | null;
  /** What the drop is now (F06h); null before any run and after Stop (which leaves the mock's drop as it was). */
  stage: SimStage | null;
  /** The drop's start (ISO), once scheduled. */
  startAt: string | null;
  phaseIndex: number | null;
  /** Bids in this drop (the user's and the bots'). */
  bids: number;
  leader: string | null;
  /** Set once the drop closed: the winner, or null with no bid. */
  winner: string | null | undefined;
  /** The last control call that failed, if any (the fake live server not running…). */
  error: string | null;
}

export interface SimulatedDrop {
  readonly state: SimState;
  /** The highest seq this driver sent the page: a demo room chosen after it starts above it (review L1). */
  readonly highestSeq: number;
  /** A new drop, scheduled to start after the lead (stops the one running). */
  start(speed: SimSpeed): Promise<void>;
  /**
   * Before the start only (B25, ADR-F12; F25b): the start moves on by the lead and the drop stays SCHEDULED, its first
   * start kept as `postponedFromStartAt`, entries carried over; WS `postponed` with the new `startAt`. False when there
   * was nothing to postpone (no drop, or it already started: review L4).
   */
  postpone(): boolean;
  /** Every timer cleared; resolves once the sends already queued are done (review Q1). */
  stop(): Promise<void>;
}

/** The drop as a snapshot describes it: what `snapshotOf` and `youOf` need beyond the mock. */
export interface RoomView {
  status: Snapshot["status"];
  startAtMs: number;
  /** Null before the start (SCHEDULED). */
  startedAtMs: number | null;
  /** The running deadline; the close time once AWARDED / NO_WINNER (contract); null before the start. */
  deadlineMs: number | null;
  phases: readonly Phase[];
  seq: number;
  bidCount: number;
  leader: string | null;
}

const iso = (ms: number) => new Date(ms).toISOString();

/**
 * The `snapshot` a `sub` gets for the drop as `view` says, with the rest from the mock (its rules, feed, count and the
 * user's registration). Clock fields as the contract has them per status: none before the start, frozen at the close.
 */
export function snapshotOf(db: MockDb, dropId: string, view: RoomView, nowMs: number): Snapshot {
  const drop = db.drops[dropId]!;
  const feed = db.bids[dropId] ?? [];
  const last = feed.at(-1);
  const running = view.status === "LIVE" || view.status === "PAUSED";
  const ended = view.status === "AWARDED" || view.status === "NO_WINNER";
  const startedAtMs = running || ended ? view.startedAtMs : null;
  const clockMs = ended && view.deadlineMs !== null ? Math.min(nowMs, view.deadlineMs) : nowMs;
  const elapsedMs = startedAtMs === null ? 0 : Math.max(0, clockMs - startedAtMs);
  const next =
    running && startedAtMs !== null
      ? nextPhaseAt({ startedAtMs, pausedTotalMs: 0, nowMs, phases: view.phases })
      : null;
  return {
    type: "snapshot",
    dropId,
    seq: view.seq,
    serverTime: iso(nowMs),
    status: view.status,
    startAt: iso(view.startAtMs),
    startedAt: startedAtMs === null ? null : iso(startedAtMs),
    pausedTotalMs: 0,
    deadlineAt: startedAtMs === null || view.deadlineMs === null ? null : iso(view.deadlineMs),
    phaseIndex: startedAtMs === null ? null : phaseIndex(elapsedMs, view.phases),
    resetS: startedAtMs === null ? null : resetSeconds(elapsedMs, view.phases),
    nextPhaseAt: next === null ? null : iso(next),
    // Each with its kind (0.13.28), as the server sends them: the V2 room names phases by kind only.
    phases: [...view.phases],
    ladderSantim: [...drop.ladderSantim],
    maxBids: drop.ladderSantim.length,
    entryFeeSantim: drop.entryFeeSantim,
    maxSpendSantim: drop.maxSpendSantim,
    bidCount: view.bidCount,
    registeredCount: drop.registeredCount,
    leaderHandle: view.leader,
    // "Only if the leader opted in" (contract): their last row carries the mask then (review C5).
    leaderPhoneMask: last && last.handle === view.leader ? (last.phoneMask ?? null) : null,
    // Oldest first, as the server sends them (0.6.0).
    recentBids: feed.slice(-20).map((row) => ({
      seq: row.seq,
      handle: row.handle,
      phoneMask: row.phoneMask,
      at: row.acceptedAt,
    })),
    isRegistered: Boolean(db.myDrops[dropId]),
  };
}

/** The user's `you`, from the mock (their registration, the wallet, limits); null for a spectator (contract: no you). */
export function youOf(db: MockDb, dropId: string, view: RoomView, nowMs: number): You | null {
  const drop = db.drops[dropId]!;
  const mine = db.myDrops[dropId];
  if (!mine) return null;
  const open = view.status === "SCHEDULED" || view.status === "LIVE" || view.status === "PAUSED";
  const left = open && mine.bidsUsed < drop.ladderSantim.length;
  return {
    type: "you",
    dropId,
    seq: view.seq,
    serverTime: iso(nowMs),
    isRegistered: true,
    entryPaidSantim: mine.entryPaidSantim,
    bidsUsed: mine.bidsUsed,
    maxBids: drop.ladderSantim.length,
    spentSantim: mine.spentSantim,
    nextBidNumber: left ? mine.bidsUsed + 1 : null,
    nextFeeSantim: left ? drop.ladderSantim[mine.bidsUsed]! : null,
    balanceSantim: db.wallet.balanceSantim,
    freeTokens: 0, // paid bids only (ADR-F09); the contract still requires the field
    isLeader: view.leader === db.me.handle,
    todaySpentSantim: db.me.limits.todaySpentSantim,
    dailyLimitSantim: db.me.limits.dailyLimitSantim,
    monthSpentSantim: db.me.limits.monthSpentSantim,
    monthlyLimitSantim: db.me.limits.monthlyLimitSantim,
    breakUntil: db.me.breakUntil,
  };
}

/**
 * The `lobby` (or `lobby.tick`) a user who hasn't joined gets for a LIVE or PAUSED drop (0.13.0, B21): the
 * snapshot's clock and counts, nothing else (no feed, no leader, no `you`).
 */
export function lobbyOf(
  db: MockDb,
  dropId: string,
  view: RoomView,
  nowMs: number,
  type: "lobby" | "lobby.tick" = "lobby",
): Lobby | LobbyTick {
  const snapshot = snapshotOf(db, dropId, view, nowMs);
  const index = snapshot.phaseIndex ?? 0;
  const deadlineMs = snapshot.deadlineAt === null ? null : Date.parse(snapshot.deadlineAt);
  return {
    type,
    dropId,
    seq: snapshot.seq,
    serverTime: snapshot.serverTime,
    status: view.status === "PAUSED" ? "PAUSED" : "LIVE",
    deadlineAt: snapshot.deadlineAt,
    pausedAt: snapshot.pausedAt ?? null,
    phase: {
      index,
      // The drop's own kind for this phase (0.13.28); null stays null (a 6–8-phase drop has no phase word).
      kind: view.phases[index]?.kind ?? null,
      resetS: snapshot.resetS ?? view.phases[index]?.resetS ?? 0,
    },
    nextPhaseAt: snapshot.nextPhaseAt,
    registeredCount: snapshot.registeredCount,
    bidCount: snapshot.bidCount,
    joinOpen: view.status === "LIVE" && deadlineMs !== null && nowMs < deadlineMs,
  } as Lobby | LobbyTick;
}

/** The lifecycle messages a user who hasn't joined still gets (0.13.0): never bids, `you` or `registered`. */
const LIFECYCLE = new Set<DropMessage["type"]>([
  "started",
  "phase.soon",
  "paused",
  "resumed",
  "closed",
  "cancelled",
  "postponed",
]);

/**
 * The reply every new `sub` gets (0.13.0, B21): a user in the drop gets the snapshot, then their `you`; one who hasn't
 * joined gets the lobby while it runs, nothing before the start (lifecycle messages only) and the snapshot once ended.
 */
export function replyOf(db: MockDb, dropId: string, view: RoomView, nowMs: number): DropMessage[] {
  const you = youOf(db, dropId, view, nowMs);
  if (you) return [snapshotOf(db, dropId, view, nowMs), you];
  if (view.status === "LIVE" || view.status === "PAUSED") return [lobbyOf(db, dropId, view, nowMs)];
  if (view.status === "SCHEDULED") return [];
  return [snapshotOf(db, dropId, view, nowMs)];
}

/**
 * What a push sends a user who hasn't joined (0.13.0): its lifecycle messages, then the lobby's update — a `lobby`
 * after `started`, else a `lobby.tick` at most once a second (`lastTickMs`, the caller's).
 */
export function pushFor(
  db: MockDb,
  dropId: string,
  view: RoomView,
  nowMs: number,
  messages: readonly DropMessage[],
  lastTickMs: number,
): { messages: DropMessage[]; tickedAt: number } {
  if (db.myDrops[dropId]) return { messages: [...messages], tickedAt: lastTickMs };
  const lifecycle = messages.filter((message) => LIFECYCLE.has(message.type));
  const running = view.status === "LIVE" || view.status === "PAUSED";
  if (!running) return { messages: lifecycle, tickedAt: lastTickMs };
  if (lifecycle.some((message) => message.type === "started")) {
    return { messages: [...lifecycle, lobbyOf(db, dropId, view, nowMs)], tickedAt: nowMs };
  }
  if (lifecycle.length === 0 && nowMs - lastTickMs < 1000)
    return { messages: [], tickedAt: lastTickMs };
  return {
    messages: [...lifecycle, lobbyOf(db, dropId, view, nowMs, "lobby.tick")],
    tickedAt: nowMs,
  };
}

/** The drop as the mock holds it (a fresh page's fixtures: F06h plan D1's reload alignment). */
export function mockView(db: MockDb, dropId: string): RoomView {
  const drop = db.drops[dropId];
  if (!drop) throw new Error(`The mock has no drop ${dropId}.`);
  // The socket's statuses: a prize delivered or forfeited still shows AWARDED; DRAFT is never shown.
  const status: Snapshot["status"] =
    drop.status === "FULFILLED" || drop.status === "FORFEITED"
      ? "AWARDED"
      : drop.status === "DRAFT"
        ? "SCHEDULED"
        : drop.status;
  const startAtMs = Date.parse(drop.startAt);
  const started = status !== "SCHEDULED" && status !== "POSTPONED";
  const bidCount = drop.bidCount ?? 0;
  return {
    status,
    startAtMs,
    startedAtMs: started ? startAtMs : null,
    deadlineMs: drop.deadlineAt ? Date.parse(drop.deadlineAt) : null,
    phases: drop.phases,
    seq: Math.max(bidCount, ...(db.bids[dropId] ?? []).map((row) => row.seq)),
    bidCount,
    leader: db.leaders[dropId] ?? null,
  };
}

interface Run {
  readonly speed: SimSpeed;
  readonly phases: readonly Phase[];
  /** The lead before the start (a postpone moves it on by as much) and how early a phase is announced. */
  readonly leadS: number;
  readonly soonS: number;
  readonly maxDurationS: number | null;
  /** When the drop starts (scheduled) or started; a postpone moves it on. */
  startAtMs: number;
  /** The first start, once postponed (B25's `postponedFromStartAt`). */
  firstStartAtMs: number | null;
  /** The seq the drop started at (above every seq sent before): its bid count is `seq − base`. */
  readonly base: number;
  stage: SimStage;
  seq: number;
  deadlineMs: number;
  leader: string | null;
  /** The count and the user's registration the room was last told (a join is pushed once, plan D3). */
  registeredCount: number;
  registered: boolean;
  /**
   * The balance the room was last given: the reply at the start and at a join (the room asks again on `registered`),
   * and each `you` pushed. The mock's balance moving otherwise is a top-up (F06c B3).
   */
  balanceSantim: number;
  /** Bot bids in the final phase so far: each makes the next answer likelier to be skipped. */
  finalBotBids: number;
  /** No more timers: closed, or stopped. */
  closed: boolean;
  /** When it closed: the frozen snapshot's deadline (contract: AWARDED / NO_WINNER, deadlineAt = the close time). */
  closedAtMs: number | null;
  winner: string | null | undefined;
}

export function createSimulatedDrop({
  mocks,
  control,
  dropId,
  now = () => Date.now(),
  random = Math.random,
  short = false,
  onChange = () => {},
}: {
  mocks: Pick<MockControls, "db" | "reset">;
  control: FakeLiveControl;
  dropId: string;
  now?: () => number;
  random?: () => number;
  /** e2e only: the fast drop as {@link SIM_SHORT} (F66b item 8). */
  short?: boolean;
  onChange?: () => void;
}): SimulatedDrop {
  let run: Run | null = null;
  let error: string | null = null;
  /** The highest seq sent to the page in any drop: a new drop starts there (the client ignores an older `you`). */
  let sentSeq = 0;
  /** When the last `lobby.tick` went to a user who hasn't joined (≤ 1/s, 0.13.0). */
  let lastTickMs = 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let botTimer: ReturnType<typeof setTimeout> | null = null;
  let deadlineTimer: ReturnType<typeof setTimeout> | null = null;
  /** The start, re-armed by a postpone. */
  let startTimer: ReturnType<typeof setTimeout> | null = null;
  /** Control calls in order: a push never overtakes the reply before it. */
  let queue: Promise<void> = Promise.resolve();

  const db = (): MockDb => mocks.db;
  const after = (ms: number, task: () => void) => {
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        task();
      },
      Math.max(0, ms),
    );
    timers.add(timer);
    return timer;
  };
  const cancel = (timer: ReturnType<typeof setTimeout> | null) => {
    if (timer === null) return;
    clearTimeout(timer);
    timers.delete(timer);
  };
  const clearAll = () => {
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    botTimer = null;
    deadlineTimer = null;
    startTimer = null;
  };

  const elapsed = (r: Run, nowMs: number) => nowMs - r.startAtMs;
  const clock = (r: Run, nowMs: number) => ({
    startedAtMs: r.startAtMs,
    pausedTotalMs: 0,
    nowMs,
  });

  // —— Messages, from the run and the mock's state (the user's own figures are the mock's) ——
  const base = (r: Run, nowMs: number) => ({ dropId, seq: r.seq, serverTime: iso(nowMs) });

  const viewOf = (r: Run): RoomView => ({
    // CLOSED is reserved (contract DropStatus): an end with a winner is AWARDED, without one NO_WINNER.
    status:
      r.stage === "scheduled"
        ? "SCHEDULED"
        : r.stage === "live"
          ? "LIVE"
          : r.winner === null
            ? "NO_WINNER"
            : "AWARDED",
    startAtMs: r.startAtMs,
    startedAtMs: r.stage === "scheduled" ? null : r.startAtMs,
    deadlineMs: r.stage === "scheduled" ? null : (r.closedAtMs ?? r.deadlineMs),
    phases: r.phases,
    seq: r.seq,
    // This drop's bids: the seqs start above what the room held before (review Q3/C2).
    bidCount: r.seq - r.base,
    leader: r.leader,
  });

  function you(r: Run, nowMs: number): You {
    // Only sent for a registered user (a bid of theirs, their being outbid, a top-up).
    const message = youOf(db(), dropId, viewOf(r), nowMs)!;
    r.balanceSantim = message.balanceSantim;
    return message;
  }

  function bid(r: Run, nowMs: number, handle: string, phoneMask: string | null): Bid {
    return {
      ...base(r, nowMs),
      type: "bid",
      bid: { seq: r.seq, handle, phoneMask, at: iso(nowMs) },
      deadlineAt: iso(r.deadlineMs),
      leaderHandle: handle,
      bidCount: r.seq - r.base,
      phaseIndex: phaseIndex(elapsed(r, nowMs), r.phases),
      resetS: resetSeconds(elapsed(r, nowMs), r.phases),
    };
  }

  // —— Sending: the reply every new `sub` gets, then the push (review L1: a `sub` the push causes — a gap — must get
  // the state after it, never the one before; a repeat of the same seq is a duplicate the client ignores) ——
  const call = (operation: Parameters<FakeLiveControl>[0]) => {
    queue = queue
      .then(() => control(operation))
      .then(
        () => {
          if (error === null) return;
          error = null;
          onChange();
        },
        (failure: unknown) => {
          error = failure instanceof Error ? failure.message : String(failure);
          onChange();
        },
      );
    return queue;
  };
  function send(r: Run, messages: DropMessage[], nowMs: number) {
    sentSeq = Math.max(sentSeq, ...messages.map((message) => message.seq));
    void call({ do: "reply", dropId, messages: replyOf(db(), dropId, viewOf(r), nowMs) });
    // A user who hasn't joined gets the lifecycle messages and the lobby's ticks, not the room (0.13.0).
    const pushed = pushFor(db(), dropId, viewOf(r), nowMs, messages, lastTickMs);
    lastTickMs = pushed.tickedAt;
    if (pushed.messages.length > 0) void call({ do: "push", messages: pushed.messages });
    onChange();
  }

  // —— Before the start: the user's join, through the mock (F06h plan D3) ——
  function checkJoin(r: Run) {
    if (run !== r || r.closed || r.stage !== "scheduled") return;
    const state = db();
    const count = state.drops[dropId]!.registeredCount;
    const registered = Boolean(state.myDrops[dropId]);
    if (count === r.registeredCount && registered === r.registered) return;
    r.registeredCount = count;
    r.registered = registered;
    const nowMs = now();
    // `registered` carries the bid seq (contract); the room asks for its `you` again with a `sub` (F07a D5).
    const message: Registered = { ...base(r, nowMs), type: "registered", registeredCount: count };
    send(r, [message], nowMs);
    // The reply has the balance after the entry fee, and the room asks for it on `registered`.
    r.balanceSantim = state.wallet.balanceSantim;
  }

  /**
   * The mock's balance moved without a bid (a top-up credited, F06c B3): the user's `you` with it, and the reply. A real
   * server sends no `you` for a top-up (the room asks again with a `sub` on the PAID); the demo pushes one too, so a
   * re-sub that beats this 100 ms look still ends on the new balance. After the user's own bids, which carry theirs.
   */
  function checkBalance(r: Run) {
    if (run !== r || r.closed) return;
    const state = db();
    if (!state.myDrops[dropId] || state.wallet.balanceSantim === r.balanceSantim) return;
    const nowMs = now();
    send(r, [you(r, nowMs)], nowMs);
  }

  /** At `startAt` (F06h plan D4): LIVE in the mock and the room, then the bots. */
  function beginLive(r: Run) {
    if (run !== r || r.closed || r.stage !== "scheduled") return;
    checkJoin(r); // a join just before the start is counted first
    const nowMs = now();
    r.stage = "live";
    r.deadlineMs = r.startAtMs + r.phases[0]!.resetS * 1000;
    Object.assign(db().drops[dropId]!, { status: "LIVE", deadlineAt: iso(r.deadlineMs) });
    // At the seq of the snapshot the room holds (a lifecycle event at another seq is a gap to the client).
    const message: Started = {
      ...base(r, nowMs),
      type: "started",
      startedAt: iso(r.startAtMs),
      deadlineAt: iso(r.deadlineMs),
      resetS: r.phases[0]!.resetS,
    };
    send(r, [message], nowMs);
    armDeadline(r);
    scheduleBot(r);
    announcePhases(r);
  }

  // —— The live drop ——
  function armDeadline(r: Run) {
    cancel(deadlineTimer);
    deadlineTimer = after(r.deadlineMs - now(), () => close(r));
  }

  function close(r: Run) {
    if (run !== r || r.closed || r.stage !== "live") return;
    const nowMs = now();
    flushUser(r);
    if (r.deadlineMs > nowMs) return armDeadline(r); // the user's bid just moved it
    r.closed = true;
    r.stage = "closed";
    r.winner = r.leader;
    // When the clock ran out (the last deadline, contract), not when a late timer noticed it (review C2).
    r.closedAtMs = r.deadlineMs;
    const message: Closed = {
      ...base(r, nowMs),
      type: "closed",
      closedAt: iso(r.closedAtMs),
      winnerHandle: r.leader,
      totalBids: r.seq - r.base,
      // The head of the chain: the last bid row's hash (the mock's `publicBid`), the genesis without a bid.
      finalHash: mockHash(r.seq),
    };
    // The mock first (status, result, award: closeDrop), so the result page's first read after `closed` has it.
    alignMock(db(), dropId, [message], new Date(nowMs));
    clearAll();
    send(r, [message], nowMs);
  }

  /** The next bot answer, after 20–90 % of the reset; in the final phase it may give up (plan G2). */
  function scheduleBot(r: Run) {
    cancel(botTimer);
    botTimer = null;
    const nowMs = now();
    const index = phaseIndex(elapsed(r, nowMs), r.phases);
    if (index === r.phases.length - 1 && random() < FADE_STEP * (r.finalBotBids + 1)) return;
    const resetMs = resetSeconds(elapsed(r, nowMs), r.phases) * 1000;
    botTimer = after((0.2 + 0.7 * random()) * resetMs, () => botBids(r));
  }

  function botBids(r: Run) {
    botTimer = null;
    if (run !== r || r.closed || r.stage !== "live") return;
    flushUser(r); // the user's accepted bid goes out before anyone's next one
    const nowMs = now();
    if (nowMs >= r.deadlineMs) return;
    const others = SIM_BOTS.filter((handle) => handle !== r.leader);
    const handle = others[Math.floor(random() * others.length)] ?? others[0]!;
    const userLed = r.leader === db().me.handle;
    if (phaseIndex(elapsed(r, nowMs), r.phases) === r.phases.length - 1) r.finalBotBids += 1;
    r.seq += 1;
    r.deadlineMs = newDeadline({
      ...clock(r, nowMs),
      currentDeadlineMs: r.deadlineMs,
      phases: r.phases,
    }).deadlineMs;
    r.leader = handle;
    const message = bid(r, nowMs, handle, null);
    alignMock(db(), dropId, [message], new Date(nowMs));
    // The outbid user's state follows their being outbid (plan D3).
    send(r, userLed ? [message, you(r, nowMs)] : [message], nowMs);
    armDeadline(r);
    scheduleBot(r);
  }

  /** The user's bids the mock accepted since the last look: `bid` then `you`, each (plan D2). */
  function flushUser(r: Run) {
    if (run !== r || r.closed || r.stage !== "live") return;
    const state = db();
    const rows = (state.bids[dropId] ?? []).filter(
      (row) => row.seq > r.seq && row.handle === state.me.handle,
    );
    if (rows.length === 0) return;
    const nowMs = now();
    // Two accepted bids in one look (rare: the button locks until each answer) both get the mock's latest deadline and
    // the user's latest figures; the last pair is right, as the server's next messages would be (review L3).
    for (const row of rows) {
      r.seq = row.seq;
      r.leader = row.handle;
      const deadline = state.drops[dropId]!.deadlineAt;
      if (deadline) r.deadlineMs = Date.parse(deadline);
      const message = bid(r, Date.parse(row.acceptedAt), row.handle, row.phoneMask ?? null);
      send(r, [message, you(r, nowMs)], nowMs);
    }
    armDeadline(r);
    scheduleBot(r);
  }

  /** Every 100 ms: a join before the start, the user's accepted bids once live. */
  function watch(r: Run) {
    after(SIM_WATCH_MS, () => {
      if (run !== r || r.closed) return;
      if (r.stage === "scheduled") checkJoin(r);
      else flushUser(r);
      checkBalance(r);
      watch(r);
    });
  }

  function announcePhases(r: Run) {
    r.phases.forEach((phase, index) => {
      if (index === 0) return;
      const startsMs = r.startAtMs + phase.fromS * 1000;
      after(startsMs - r.soonS * 1000 - now(), () => {
        if (run !== r || r.closed || r.deadlineMs <= now()) return;
        const message: PhaseSoon = {
          ...base(r, now()),
          type: "phase.soon",
          nextPhaseIndex: index,
          at: iso(startsMs),
          newResetS: phase.resetS,
        };
        send(r, [message], now());
      });
    });
  }

  return {
    get state() {
      const nowMs = now();
      return {
        running: run !== null && !run.closed,
        speed: run?.speed ?? null,
        stage: run?.stage ?? null,
        startAt: run ? iso(run.startAtMs) : null,
        phaseIndex:
          run && run.stage !== "scheduled"
            ? phaseIndex(Math.max(0, elapsed(run, nowMs)), run.phases)
            : null,
        bids: run ? run.seq - run.base : 0,
        leader: run?.leader ?? null,
        winner: run?.winner,
        error,
      };
    },

    async start(speed) {
      clearAll();
      run = null;
      const nowMs = now();
      // Above every seq the room may hold: this driver's, and a demo room's or event's, which the mock was aligned to
      // (the client ignores an older `you`).
      const shown = db();
      const floor = Math.max(
        sentSeq,
        shown.drops[dropId]?.bidCount ?? 0,
        ...(shown.bids[dropId] ?? []).map((row) => row.seq),
      );
      // The mock as this drop's server: fixtures again, then the drop scheduled, joining open, the user not in it.
      mocks.reset();
      const state = db();
      const drop = state.drops[dropId];
      if (!drop) throw new Error(`The mock has no drop ${dropId}.`);
      const shortened = short && speed === "fast";
      const phases = shortened ? SIM_SHORT.phases : SIM_PHASES[speed];
      const leadS = shortened ? SIM_SHORT.leadS : SIM_LEAD_S[speed];
      const soonS = shortened ? SIM_SHORT.soonS : SOON_S[speed];
      // No hard stop (the V2 rule, contract 0.13.0, B26): every drop ends on its bids; real keeps the mock drop's own.
      const maxDurationS = speed === "fast" ? null : drop.maxDurationS;
      const startAtMs = nowMs + leadS * 1000;
      const r: Run = {
        speed,
        phases,
        leadS,
        soonS,
        maxDurationS,
        startAtMs,
        firstStartAtMs: null,
        base: floor,
        stage: "scheduled",
        seq: floor,
        deadlineMs: startAtMs + phases[0]!.resetS * 1000,
        leader: null,
        registeredCount: drop.registeredCount,
        registered: false,
        balanceSantim: state.wallet.balanceSantim,
        finalBotBids: 0,
        closed: false,
        closedAtMs: null,
        winner: undefined,
      };
      Object.assign(drop, {
        status: "SCHEDULED",
        startAt: iso(startAtMs),
        registrationOpensAt: iso(startAtMs - JOIN_OPENS_BEFORE_MS),
        registrationClosesAt: iso(startAtMs),
        deadlineAt: null,
        phases: phases.map((phase) => ({ ...phase })),
        maxDurationS,
        // The mock numbers the user's first bid from here (its feed is empty): above the room's seqs.
        bidCount: r.seq,
        winnerHandle: null,
      });
      state.bids[dropId] = [];
      state.leaders[dropId] = null;
      delete state.myDrops[dropId];
      delete state.results[dropId];
      delete state.claims[dropId];
      run = r;
      // As choosing a demo room: cut the sockets (the room subscribes again), then the reply every `sub` gets. A
      // refusal (the fake server not running) means no drop: it rejects, and no timer is armed (review Q4).
      const starting = queue.then(async () => {
        await control({ do: "reset" });
        await control({ do: "reply", dropId, messages: replyOf(state, dropId, viewOf(r), nowMs) });
      });
      queue = starting.catch(() => {});
      try {
        await starting;
        sentSeq = Math.max(sentSeq, r.seq);
        error = null;
      } catch (failure) {
        if (run === r) {
          run = null;
          mocks.reset(); // the mock as the page had it, not a scheduled drop that never starts (review Q4)
        }
        error = failure instanceof Error ? failure.message : String(failure);
        onChange();
        throw failure;
      }
      onChange();
      if (run !== r) return; // stopped or restarted meanwhile
      // The run's start, not this call's: a postpone during the wait above has moved it (review Q2).
      startTimer = after(r.startAtMs - now(), () => beginLive(r));
      watch(r);
    },

    postpone() {
      const r = run;
      if (!r || r.closed || r.stage !== "scheduled") return false;
      const nowMs = now();
      r.firstStartAtMs ??= r.startAtMs;
      r.startAtMs = Math.max(r.startAtMs, nowMs) + r.leadS * 1000;
      r.deadlineMs = r.startAtMs + r.phases[0]!.resetS * 1000;
      // The mock as the server keeps it (B25): still SCHEDULED, the new start, the first one kept.
      Object.assign(db().drops[dropId]!, {
        startAt: iso(r.startAtMs),
        registrationClosesAt: iso(r.startAtMs),
        postponedFromStartAt: iso(r.firstStartAtMs),
      });
      const message: Extract<DropMessage, { type: "postponed" }> = {
        ...base(r, nowMs),
        type: "postponed",
        startAt: iso(r.startAtMs),
        postponedFromStartAt: iso(r.firstStartAtMs),
      };
      send(r, [message], nowMs);
      cancel(startTimer);
      startTimer = after(r.startAtMs - now(), () => beginLive(r));
      return true;
    },

    get highestSeq() {
      return sentSeq;
    },

    stop() {
      clearAll();
      if (run && !run.closed) run.closed = true;
      run = null;
      onChange();
      return queue;
    },
  };
}
