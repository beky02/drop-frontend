// The practice round (F35; CLAUDE.md rule 6): a local drop on core-ts's clock rules against labelled bots, client-only,
// no money and no network. Times are passed in (`start(now)`, `bid(now)`, `advance(now)`): the app drives it from its
// one shared ticker, so there is no timer here, and a test runs it on a fake clock. The phases and the ladder's length
// come from the app (`config.defaultDrop`); the round starts late in the schedule (`startAtS`) so it lasts about a
// minute.
import { newDeadline, phaseIndex, resetSeconds, type Phase, type PhaseKind } from "@drop/core-ts";
import { seededRandom } from "./random";

/** Who bid: the user, or a practice bot. */
export const YOU = "you";

export interface PracticeOptions {
  /** The drop's phases (`config.defaultDrop.phases`). */
  phases: readonly Phase[];
  /** Bids each player may make: the ladder's length (`config.defaultDrop.ladderSantim.length`). */
  maxBids: number;
  /** Running time the round starts at, in seconds (a phase's `fromS`: the Final phase's for a one-minute round). */
  startAtS: number;
  /** 3–6 bots, "Bot_1"… */
  botCount: number;
  seed: number;
}

export interface PracticeBid {
  /** `YOU`, or "Bot_1"… */
  by: string;
  bot: boolean;
  atMs: number;
}

export interface PracticeState {
  status: "intro" | "running" | "ended";
  /** When the clock reaches 0:00 (null before the start). */
  deadlineMs: number | null;
  /** What a bid resets the clock to now, and its phase. */
  resetS: number;
  phaseKind: PhaseKind | undefined;
  /** Newest first. */
  bids: readonly PracticeBid[];
  leader: PracticeBid | null;
  myBidsLeft: number;
  /** Once ended: your bid was the last. */
  won: boolean | null;
  /**
   * The latest time the round has seen (a tap's or a tick's), null before the start. Time never goes back: an earlier
   * time passed in (the shared ticker lagging a tap) counts as this one, and a clock reads from it.
   */
  atMs: number | null;
}

export type BidAnswer = "accepted" | "late" | "leading" | "used-up" | "not-running";

export interface PracticeRound {
  readonly state: PracticeState;
  start(nowMs: number): void;
  /** The user's bid: free, never sent anywhere; refused by the real rules (late, while leading, past the ladder). */
  bid(nowMs: number): BidAnswer;
  /** Plays the bots and the clock up to `nowMs`. */
  advance(nowMs: number): void;
}

/** A bot waits at least this long after the last bid, and stops this long before 0:00 at the latest. */
const BOT_MIN_WAIT_MS = 2_000;
const BOT_MARGIN_MS = 1_500;
/**
 * After each bid, the chance that no bot answers it (so a round always ends, in about a minute). Never at the start:
 * a bot always opens, so "bots are bidding" holds and a round nobody else bid in can't end with no winner.
 */
const BOTS_STOP = 0.3;

export function createPracticeRound(options: PracticeOptions): PracticeRound {
  const { phases, maxBids, startAtS, botCount, seed } = options;
  const random = seededRandom(seed);
  const bots = Array.from({ length: Math.max(0, botCount) }, (_, i) => `Bot_${i + 1}`);
  const used = new Map<string, number>();
  let startedAtMs = 0; // the round's virtual start: running time = now − this
  let nextBot: { by: string; atMs: number } | null = null;
  let state: PracticeState = {
    status: "intro",
    deadlineMs: null,
    resetS: phases[phaseIndex(startAtS * 1000, phases)]!.resetS,
    phaseKind: phases[phaseIndex(startAtS * 1000, phases)]!.kind ?? undefined,
    bids: [],
    leader: null,
    myBidsLeft: maxBids,
    won: null,
    atMs: null,
  };
  /** `nowMs`, never earlier than a time already seen (the round's own clock only moves on). */
  const seen = (nowMs: number) => {
    const at = state.atMs === null ? nowMs : Math.max(state.atMs, nowMs);
    state = { ...state, atMs: at };
    return at;
  };

  const clock = (nowMs: number) => ({ startedAtMs, pausedTotalMs: 0, nowMs });
  const phaseAt = (nowMs: number) => {
    const elapsed = nowMs - startedAtMs;
    const index = phaseIndex(elapsed, phases);
    return { resetS: resetSeconds(elapsed, phases), phaseKind: phases[index]!.kind ?? undefined };
  };

  /** The next bot's bid after one at `afterMs`: a bot that isn't leading and has bids left, before 0:00, or none. */
  const schedule = (afterMs: number, opening = false) => {
    nextBot = null;
    if (!opening && random() < BOTS_STOP) return;
    const leader = state.leader?.by ?? null;
    const free = bots.filter((bot) => bot !== leader && (used.get(bot) ?? 0) < maxBids);
    if (free.length === 0 || state.deadlineMs === null) return;
    const latest = state.deadlineMs - BOT_MARGIN_MS;
    const earliest = afterMs + BOT_MIN_WAIT_MS;
    if (latest <= earliest) return;
    const atMs = Math.floor(earliest + random() * (latest - earliest));
    nextBot = { by: free[Math.floor(random() * free.length)]!, atMs };
  };

  const accept = (by: string, atMs: number) => {
    const { deadlineMs } = newDeadline({
      ...clock(atMs),
      currentDeadlineMs: state.deadlineMs!,
      phases,
    });
    const bid: PracticeBid = { by, bot: by !== YOU, atMs };
    used.set(by, (used.get(by) ?? 0) + 1);
    state = {
      ...state,
      ...phaseAt(atMs),
      deadlineMs,
      bids: [bid, ...state.bids],
      leader: bid,
      myBidsLeft: maxBids - (used.get(YOU) ?? 0),
    };
    schedule(atMs);
  };

  const advance = (time: number) => {
    if (state.status !== "running") return;
    const nowMs = seen(time);
    while (state.status === "running") {
      const deadline = state.deadlineMs!;
      if (nextBot && nextBot.atMs <= nowMs && nextBot.atMs < deadline) {
        accept(nextBot.by, nextBot.atMs);
        continue;
      }
      if (nowMs >= deadline) {
        state = { ...state, status: "ended", won: state.leader?.by === YOU, ...phaseAt(deadline) };
        nextBot = null;
        return;
      }
      state = { ...state, ...phaseAt(nowMs) };
      return;
    }
  };

  return {
    get state() {
      return state;
    },
    start(time) {
      if (state.status !== "intro") return;
      const nowMs = seen(time);
      startedAtMs = nowMs - startAtS * 1000;
      const { resetS, phaseKind } = phaseAt(nowMs);
      state = { ...state, status: "running", deadlineMs: nowMs + resetS * 1000, resetS, phaseKind };
      schedule(nowMs, true);
    },
    bid(time) {
      if (state.status === "intro") return "not-running";
      advance(time);
      const nowMs = state.atMs ?? time;
      if (state.status !== "running") return state.status === "ended" ? "late" : "not-running";
      if (state.leader?.by === YOU) return "leading";
      if ((used.get(YOU) ?? 0) >= maxBids) return "used-up";
      accept(YOU, nowMs);
      return "accepted";
    },
    advance,
  };
}
