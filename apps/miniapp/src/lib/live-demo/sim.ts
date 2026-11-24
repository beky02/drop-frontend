// The simulated drop (F06g plan): a whole live drop that runs by itself in `pnpm dev`, as one server would. The page
// drives it (plan G1): the browser mock stays the authority for the user's bids (its 201/409), the driver keeps the
// mock in step with everything it sends (alignMock), and the fake live server only carries the messages (its control
// API's reset, reply and push). Mock-only, beside the demo panel: never in a live build (DEMO_MARKER in panel.tsx).
import type { MockDb } from "@drop/api/mocks";
import type { MockControls } from "@drop/api/mocks/browser";
import { newDeadline, nextPhaseAt, phaseIndex, resetSeconds } from "@drop/core-ts";
import type { Bid, Closed, DropMessage, Phase, PhaseSoon, Snapshot, You } from "@drop/live";
import { SAMPLE_PHASES } from "@drop/live/testing";
import { alignMock } from "./align";
import type { FakeLiveControl } from "./demo";

export type SimSpeed = "fast" | "real";

/** Fast: a drop of about 1½–2 minutes (plan G2). Real: the stories' phases (5:00 / 3:00 / 1:00 / 0:30). */
export const SIM_PHASES: Record<SimSpeed, readonly Phase[]> = {
  fast: [
    { fromS: 0, resetS: 20 },
    { fromS: 30, resetS: 15 },
    { fromS: 60, resetS: 10 },
    { fromS: 80, resetS: 6 },
  ],
  real: SAMPLE_PHASES,
};
/** The hard stop (contract `maxDurationS`): far past where the bots give up. Real keeps the mock drop's own. */
const FAST_MAX_DURATION_S = 600;
/** How long before a phase starts its `phase.soon` goes out. */
/**
 * How long before a phase starts its `phase.soon` goes out. The contract says 60 s; the fast drop's phases are 20–30 s
 * apart, so it announces 10 s ahead (a dev-only difference, review C3: nothing may rely on it).
 */
const SOON_S: Record<SimSpeed, number> = { fast: 10, real: 60 };
/** The demo rooms' other bidders. */
export const SIM_BOTS = ["Meron_19", "Abel_77", "Hana_8"] as const;
/** How often the driver looks for the user's new bid in the mock's feed (plan D2). */
export const SIM_WATCH_MS = 100;
/** In the final phase, each bot answer is skipped with this chance more than the last (plan G2). */
const FADE_STEP = 0.25;

export interface SimState {
  running: boolean;
  speed: SimSpeed | null;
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
  /** A new drop from 0:00 of its first phase (stops the one running). */
  start(speed: SimSpeed): Promise<void>;
  /** Every timer cleared; the room keeps what it was sent. */
  /** Every timer cleared; resolves once the sends already queued are done (review Q1). */
  stop(): Promise<void>;
}

interface Run {
  readonly speed: SimSpeed;
  readonly phases: readonly Phase[];
  readonly maxDurationS: number;
  readonly startedAtMs: number;
  /** The seq the drop started at (above every seq sent before): its bid count is `seq − base`. */
  readonly base: number;
  seq: number;
  deadlineMs: number;
  leader: string | null;
  /** Bot bids in the final phase so far: each makes the next answer likelier to be skipped. */
  finalBotBids: number;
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
  onChange = () => {},
}: {
  mocks: Pick<MockControls, "db" | "reset">;
  control: FakeLiveControl;
  dropId: string;
  now?: () => number;
  random?: () => number;
  onChange?: () => void;
}): SimulatedDrop {
  let run: Run | null = null;
  let error: string | null = null;
  /** The highest seq sent to the page in any drop: a new drop starts there (the client ignores an older `you`). */
  let sentSeq = 0;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  let botTimer: ReturnType<typeof setTimeout> | null = null;
  let deadlineTimer: ReturnType<typeof setTimeout> | null = null;
  /** Control calls in order: a push never overtakes the reply before it. */
  let queue: Promise<void> = Promise.resolve();

  const db = (): MockDb => mocks.db;
  const iso = (ms: number) => new Date(ms).toISOString();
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
  };

  const elapsed = (r: Run, nowMs: number) => nowMs - r.startedAtMs;
  const clock = (r: Run, nowMs: number) => ({
    startedAtMs: r.startedAtMs,
    pausedTotalMs: 0,
    nowMs,
  });

  // —— Messages, from the run and the mock's state (the user's own figures are the mock's) ——
  const base = (r: Run, nowMs: number) => ({ dropId, seq: r.seq, serverTime: iso(nowMs) });

  function snapshot(r: Run, nowMs: number): Snapshot {
    const drop = db().drops[dropId]!;
    const index = phaseIndex(elapsed(r, nowMs), r.phases);
    const next = nextPhaseAt({ ...clock(r, nowMs), phases: r.phases });
    return {
      ...base(r, nowMs),
      type: "snapshot",
      // CLOSED is reserved (contract DropStatus): an end with a winner is AWARDED, without one NO_WINNER.
      status: !r.closed ? "LIVE" : r.winner === null ? "NO_WINNER" : "AWARDED",
      startAt: iso(r.startedAtMs),
      startedAt: iso(r.startedAtMs),
      pausedTotalMs: 0,
      deadlineAt: iso(r.closedAtMs ?? r.deadlineMs),
      phaseIndex: index,
      resetS: resetSeconds(elapsed(r, nowMs), r.phases),
      nextPhaseAt: next === null || r.closed ? null : iso(next),
      phases: r.phases.map((phase) => ({ ...phase })),
      ladderSantim: [...drop.ladderSantim],
      entryFeeSantim: drop.entryFeeSantim,
      maxSpendSantim: drop.maxSpendSantim,
      // This drop's bids: the seqs start above what the room held before (review Q3/C2).
      bidCount: r.seq - r.base,
      registeredCount: drop.registeredCount,
      leaderHandle: r.leader,
      leaderPhoneMask: null,
      // Oldest first, as the server sends them (0.6.0).
      recentBids: (db().bids[dropId] ?? []).slice(-20).map((row) => ({
        seq: row.seq,
        handle: row.handle,
        phoneMask: row.phoneMask,
        at: row.acceptedAt,
      })),
      isRegistered: true,
    };
  }

  function you(r: Run, nowMs: number): You {
    const state = db();
    const drop = state.drops[dropId]!;
    const mine = state.myDrops[dropId]!;
    const left = mine.bidsUsed < drop.ladderSantim.length;
    return {
      ...base(r, nowMs),
      type: "you",
      isRegistered: true,
      entryPaidSantim: mine.entryPaidSantim,
      bidsUsed: mine.bidsUsed,
      spentSantim: mine.spentSantim,
      nextBidNumber: left ? mine.bidsUsed + 1 : null,
      nextFeeSantim: left ? drop.ladderSantim[mine.bidsUsed]! : null,
      balanceSantim: state.wallet.balanceSantim,
      freeTokens: 0, // paid bids only (ADR-F09); the contract still requires the field
      isLeader: r.leader === state.me.handle,
      todaySpentSantim: state.me.limits.todaySpentSantim,
      dailyLimitSantim: state.me.limits.dailyLimitSantim,
      monthSpentSantim: state.me.limits.monthSpentSantim,
      monthlyLimitSantim: state.me.limits.monthlyLimitSantim,
      breakUntil: state.me.breakUntil,
    };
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

  // —— Sending: push, then the reply every new `sub` gets, kept current (plan D4) ——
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
    void call({ do: "push", messages });
    void call({ do: "reply", dropId, messages: [snapshot(r, nowMs), you(r, nowMs)] });
    onChange();
  }

  // —— The drop ——
  function armDeadline(r: Run) {
    cancel(deadlineTimer);
    deadlineTimer = after(r.deadlineMs - now(), () => close(r));
  }

  function close(r: Run) {
    if (run !== r || r.closed) return;
    const nowMs = now();
    flushUser(r);
    if (r.deadlineMs > nowMs) return armDeadline(r); // the user's bid just moved it
    r.closed = true;
    r.winner = r.leader;
    r.closedAtMs = nowMs;
    const message: Closed = {
      ...base(r, nowMs),
      type: "closed",
      closedAt: iso(nowMs),
      winnerHandle: r.leader,
      totalBids: r.seq - r.base,
      finalHash: `sim-${r.startedAtMs}-${r.seq}`,
    };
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
    if (run !== r || r.closed) return;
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
      maxDurationS: r.maxDurationS,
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
    if (run !== r || r.closed) return;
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

  function watch(r: Run) {
    after(SIM_WATCH_MS, () => {
      if (run !== r || r.closed) return;
      flushUser(r);
      watch(r);
    });
  }

  function announcePhases(r: Run) {
    r.phases.forEach((phase, index) => {
      if (index === 0) return;
      const startsMs = r.startedAtMs + phase.fromS * 1000;
      after(startsMs - SOON_S[r.speed] * 1000 - now(), () => {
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
        phaseIndex: run ? phaseIndex(elapsed(run, nowMs), run.phases) : null,
        bids: run ? run.seq - run.base : 0,
        leader: run?.leader ?? null,
        winner: run?.winner,
        error,
      };
    },

    async start(speed) {
      clearAll();
      run = null;
      const startedAtMs = now();
      // Above every seq the room may hold: this driver's, and a demo room's or event's, which the mock was aligned to
      // (the client ignores an older `you`).
      const shown = db();
      const floor = Math.max(
        sentSeq,
        shown.drops[dropId]?.bidCount ?? 0,
        ...(shown.bids[dropId] ?? []).map((row) => row.seq),
      );
      // The mock as this drop's server: fixtures again, then a fresh live drop the user joined (C1 on the first tap).
      mocks.reset();
      const state = db();
      const drop = state.drops[dropId];
      if (!drop) throw new Error(`The mock has no drop ${dropId}.`);
      const phases = SIM_PHASES[speed];
      const maxDurationS = speed === "fast" ? FAST_MAX_DURATION_S : drop.maxDurationS;
      const r: Run = {
        speed,
        phases,
        maxDurationS,
        startedAtMs,
        base: floor,
        seq: floor,
        deadlineMs: startedAtMs + phases[0]!.resetS * 1000,
        leader: null,
        finalBotBids: 0,
        closed: false,
        closedAtMs: null,
        winner: undefined,
      };
      Object.assign(drop, {
        status: "LIVE",
        startAt: iso(startedAtMs),
        deadlineAt: iso(r.deadlineMs),
        phases: phases.map((phase) => ({ ...phase })),
        maxDurationS,
        bidCount: r.seq,
        winnerHandle: null,
      });
      state.bids[dropId] = [];
      state.leaders[dropId] = null;
      state.myDrops[dropId] = {
        registeredAt: iso(startedAtMs),
        entryPaidSantim: drop.entryFeeSantim,
        bidsUsed: 0,
        spentSantim: drop.entryFeeSantim,
      };
      run = r;
      // As choosing a demo room: cut the sockets (the room subscribes again), then the reply every `sub` gets. A
      // refusal (the fake server not running) means no drop: it rejects, and no timer is armed (review Q4).
      const starting = queue.then(async () => {
        await control({ do: "reset" });
        await control({
          do: "reply",
          dropId,
          messages: [snapshot(r, startedAtMs), you(r, startedAtMs)],
        });
      });
      queue = starting.catch(() => {});
      try {
        await starting;
        sentSeq = Math.max(sentSeq, r.seq);
        error = null;
      } catch (failure) {
        if (run === r) run = null;
        error = failure instanceof Error ? failure.message : String(failure);
        onChange();
        throw failure;
      }
      onChange();
      if (run !== r) return; // stopped or restarted meanwhile
      armDeadline(r);
      scheduleBot(r);
      announcePhases(r);
      watch(r);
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
