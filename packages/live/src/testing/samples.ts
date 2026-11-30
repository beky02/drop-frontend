// Message builders for tests and the fake live servers: the Galaxy A17 live room of ws-types.test.ts (phase 3
// "Hot" at 2,200 s, Selam_42 and Meron_19 trading bids), at any start time and drop id. Test data only — never
// imported by the main entry (entry.test.ts). Nobody opted in to show their number (design-spec §8.3), so every
// `phoneMask` is null unless a test sets one.
import { phaseIndex } from "@drop/core-ts";
import type {
  Bid,
  BidRow,
  Cancelled,
  Closed,
  Lobby,
  LobbyFields,
  LobbyTick,
  Paused,
  PhaseSoon,
  Postponed,
  Registered,
  Resumed,
  Snapshot,
  Started,
  You,
} from "../ws-types";

/**
 * The fake live drop's phases: the contract's five defaults (B26), as the REST fixture's Galaxy (`PHASES_V2`), so the
 * socket's deadlines and the 201's agree past 60 min (F25b, live-clock L4): "Last call" LAST at 0:10 from 3600 s.
 */
export const SAMPLE_PHASES = [
  { fromS: 0, resetS: 300, kind: "WARMUP" },
  { fromS: 1200, resetS: 180, kind: "HEATING" },
  { fromS: 2100, resetS: 60, kind: "HOT" },
  { fromS: 2700, resetS: 30, kind: "FINAL" },
  { fromS: 3600, resetS: 10, kind: "LAST" },
] as const;

/**
 * A drop of six phases (0.13.28): admin create accepts 6–8 until B26c, and such a drop's phases all come with `kind: null`
 * (no phase word, no red). The same clock rules: resets never increasing, the last at 0:10.
 * A snapshot's `phases` override only: `liveStory` still works out every message's phaseIndex and resetS from
 * `SAMPLE_PHASES`, which has no phase at 3300 s, so script nothing on it past 3300 s (review L1).
 */
export const SAMPLE_PHASES_UNNAMED = [
  { fromS: 0, resetS: 300, kind: null },
  { fromS: 1200, resetS: 180, kind: null },
  { fromS: 2100, resetS: 60, kind: null },
  { fromS: 2700, resetS: 30, kind: null },
  { fromS: 3300, resetS: 20, kind: null },
  { fromS: 3600, resetS: 10, kind: null },
] as const;

export const SAMPLE_LADDER_SANTIM = [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000];

export interface LiveStory {
  readonly dropId: string;
  readonly startedAtMs: number;
  /** The server time `s` seconds after the start, as the contract's ISO string. */
  at(s: number): string;
  /** The phase (0-based) and its reset at `s` seconds of running time (no pauses). */
  phaseAt(s: number): { phaseIndex: number; resetS: number };
  /** A LIVE snapshot at bid `seq`, `atS` seconds in: 0:52 left, the last five bids, 1,284 joined. */
  snapshot(seq: number, atS: number, overrides?: Partial<Snapshot>): Snapshot;
  /**
   * A SCHEDULED snapshot `atS` seconds from the start (negative: before it; F07a's waiting room): no running clock, no
   * bids, 2,140 joined, the user registered. Its `you` is `you(0, atS, { bidsUsed: 0, … })`.
   */
  scheduled(atS: number, overrides?: Partial<Snapshot>): Snapshot;
  /** Bid `seq` at `atS` seconds: the clock resets to the phase's reset from then. Even seqs Selam_42, odd Meron_19. */
  bid(seq: number, atS: number, overrides?: Partial<BidRow>): Bid;
  you(seq: number, atS: number, overrides?: Partial<You>): You;
  registered(registeredCount: number, atS: number): Registered;
  started(): Started;
  phaseSoon(seq: number, atS: number, nextPhaseIndex: number): PhaseSoon;
  /** 0.13.0 (B21): with `pausedAt` (at `atS`) and the clock's time left then (`remainingMs`, default the snapshot's 0:52). */
  paused(seq: number, atS: number, remainingMs?: number): Paused;
  resumed(seq: number, atS: number, pausedTotalMs: number, deadlineAtS: number): Resumed;
  closed(seq: number, atS: number, winnerHandle: string | null): Closed;
  cancelled(seq: number, atS: number): Cancelled;
  /**
   * 0.5.0: the funding gate found too few registrations, `atS` seconds from the start (negative: before it). With
   * `newStartS` (0.13.0, B25, ADR-F12): an admin moved the start to `newStartS` (the drop stays SCHEDULED).
   */
  postponed(seq: number, atS: number, newStartS?: number): Postponed;
  /**
   * 0.13.0 (B21): what a user who hasn't joined is sent for the LIVE drop at bid `seq`, `atS` seconds in: the
   * snapshot's clock and counts, nothing else (no bids, no leader, no `you`).
   */
  lobby(seq: number, atS: number, overrides?: Partial<LobbyFields>): Lobby;
  /** The lobby's update (at most one a second, only on change): the same fields. */
  lobbyTick(seq: number, atS: number, overrides?: Partial<LobbyFields>): LobbyTick;
}

const handleOf = (seq: number) => (seq % 2 === 0 ? "Selam_42" : "Meron_19");

export function liveStory({
  dropId,
  startedAtMs,
}: {
  dropId: string;
  startedAtMs: number;
}): LiveStory {
  const at = (s: number) => new Date(startedAtMs + Math.round(s * 1000)).toISOString();
  const base = (seq: number, s: number) => ({ dropId, seq, serverTime: at(s) });
  const phaseAt = (s: number) => {
    const index = phaseIndex(Math.round(s * 1000), SAMPLE_PHASES);
    return { phaseIndex: index, resetS: SAMPLE_PHASES[index]!.resetS };
  };
  const row = (seq: number, s: number): BidRow => ({
    seq,
    handle: handleOf(seq),
    phoneMask: null,
    at: at(s),
  });

  /** The lobby's fields for the LIVE drop at bid `seq`, `atS` seconds in: the snapshot's clock and counts. */
  const lobbyFields = (seq: number, atS: number): LobbyFields => {
    const { phaseIndex: index, resetS } = phaseAt(atS);
    const next = SAMPLE_PHASES[index + 1];
    return {
      status: "LIVE",
      deadlineAt: at(atS + 52),
      pausedAt: null,
      phase: {
        index,
        kind: SAMPLE_PHASES[index]?.kind ?? null, // the drop's own kind (0.13.28), as the server sends it
        resetS,
      },
      nextPhaseAt: next ? at(next.fromS) : null,
      registeredCount: 1284,
      bidCount: seq,
      joinOpen: true,
    };
  };
  return {
    dropId,
    startedAtMs,
    at,
    phaseAt,
    snapshot(seq, atS, overrides = {}) {
      const { phaseIndex: index, resetS } = phaseAt(atS);
      const next = SAMPLE_PHASES[index + 1];
      return {
        ...base(seq, atS),
        type: "snapshot",
        status: "LIVE",
        startAt: at(0),
        startedAt: at(0),
        pausedTotalMs: 0,
        deadlineAt: at(atS + 52),
        phaseIndex: index,
        resetS,
        nextPhaseAt: next ? at(next.fromS) : null,
        phases: [...SAMPLE_PHASES],
        ladderSantim: [...SAMPLE_LADDER_SANTIM],
        maxBids: SAMPLE_LADDER_SANTIM.length,
        entryFeeSantim: 1000,
        maxSpendSantim: 16800,
        bidCount: seq,
        registeredCount: 1284,
        leaderHandle: seq > 0 ? handleOf(seq) : null,
        leaderPhoneMask: null,
        // Oldest first, as the server sends them (0.6.0), a bid every 8 s up to this one.
        recentBids: Array.from({ length: Math.min(5, seq) }, (_, i) =>
          row(seq - i, atS - 8 - i * 8),
        ).reverse(),
        isRegistered: true,
        ...overrides,
      };
    },
    scheduled(atS, overrides = {}) {
      return {
        ...base(0, atS),
        type: "snapshot",
        status: "SCHEDULED",
        startAt: at(0),
        startedAt: null,
        pausedTotalMs: 0,
        deadlineAt: null,
        phaseIndex: null,
        resetS: null,
        nextPhaseAt: null,
        phases: [...SAMPLE_PHASES],
        ladderSantim: [...SAMPLE_LADDER_SANTIM],
        maxBids: SAMPLE_LADDER_SANTIM.length,
        entryFeeSantim: 1000,
        maxSpendSantim: 16800,
        bidCount: 0,
        registeredCount: 2140,
        leaderHandle: null,
        leaderPhoneMask: null,
        recentBids: [],
        isRegistered: true,
        ...overrides,
      };
    },
    bid(seq, atS, overrides = {}) {
      const { phaseIndex: index, resetS } = phaseAt(atS);
      const bid = { ...row(seq, atS), ...overrides };
      return {
        ...base(seq, atS),
        type: "bid",
        bid,
        deadlineAt: at(atS + resetS),
        leaderHandle: bid.handle,
        bidCount: seq,
        phaseIndex: index,
        resetS,
      };
    },
    you(seq, atS, overrides = {}) {
      return {
        ...base(seq, atS),
        type: "you",
        isRegistered: true,
        entryPaidSantim: 1000,
        bidsUsed: 4,
        maxBids: SAMPLE_LADDER_SANTIM.length,
        spentSantim: 2800,
        nextBidNumber: 5,
        nextFeeSantim: 1000,
        balanceSantim: 8500,
        freeTokens: 0, // paid bids only (ADR-F09); the contract still requires the field
        isLeader: false,
        todaySpentSantim: 2800,
        dailyLimitSantim: 30000,
        monthSpentSantim: 2800,
        monthlyLimitSantim: 200000,
        breakUntil: null,
        ...overrides,
      };
    },
    registered(registeredCount, atS) {
      return { ...base(0, atS), type: "registered", registeredCount };
    },
    started() {
      return {
        ...base(0, 0),
        type: "started",
        startedAt: at(0),
        deadlineAt: at(SAMPLE_PHASES[0].resetS),
        resetS: SAMPLE_PHASES[0].resetS,
      };
    },
    phaseSoon(seq, atS, nextPhaseIndex) {
      const next = SAMPLE_PHASES[nextPhaseIndex]!;
      return {
        ...base(seq, atS),
        type: "phase.soon",
        nextPhaseIndex,
        at: at(next.fromS),
        newResetS: next.resetS,
      };
    },
    paused(seq, atS, remainingMs = 52_000) {
      return {
        ...base(seq, atS),
        type: "paused",
        reason: "Technical check",
        pausedAt: at(atS),
        remainingMs,
      };
    },
    resumed(seq, atS, pausedTotalMs, deadlineAtS) {
      return { ...base(seq, atS), type: "resumed", deadlineAt: at(deadlineAtS), pausedTotalMs };
    },
    closed(seq, atS, winnerHandle) {
      return {
        ...base(seq, atS),
        type: "closed",
        closedAt: at(atS),
        winnerHandle,
        totalBids: seq,
        finalHash: "9f2c4e",
      };
    },
    cancelled(seq, atS) {
      return { ...base(seq, atS), type: "cancelled", reason: "Supplier could not deliver" };
    },
    postponed(seq, atS, newStartS) {
      return newStartS === undefined
        ? { ...base(seq, atS), type: "postponed" }
        : {
            ...base(seq, atS),
            type: "postponed",
            startAt: at(newStartS),
            postponedFromStartAt: at(0),
          };
    },
    lobby(seq, atS, overrides = {}) {
      return { ...base(seq, atS), type: "lobby", ...lobbyFields(seq, atS), ...overrides };
    },
    lobbyTick(seq, atS, overrides = {}) {
      return { ...base(seq, atS), type: "lobby.tick", ...lobbyFields(seq, atS), ...overrides };
    },
  };
}
