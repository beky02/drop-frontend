// F35 AC 1: the practice round on core-ts's rules, with a fake clock (explicit times) and fixed seeds.
import { describe, expect, it } from "vitest";
import { createPracticeRound, YOU, type PracticeOptions } from "./engine";

const PHASES = [
  { fromS: 0, resetS: 300, kind: "WARMUP" as const },
  { fromS: 1200, resetS: 180, kind: "HEATING" as const },
  { fromS: 2100, resetS: 60, kind: "HOT" as const },
  { fromS: 2700, resetS: 30, kind: "FINAL" as const },
  { fromS: 3600, resetS: 10, kind: "LAST" as const },
];
const T0 = 1_000_000;
const options = (over: Partial<PracticeOptions> = {}): PracticeOptions => ({
  phases: PHASES,
  maxBids: 10,
  startAtS: 2700, // the Final phase: 0:30 resets, a round of about a minute
  botCount: 4,
  seed: 7,
  ...over,
});

/** Runs a round to its end, the user never bidding; returns it. Bounded: a round that never ends fails. */
function runToEnd(round: ReturnType<typeof createPracticeRound>, from = T0) {
  let now = from;
  for (let step = 0; step < 100_000 && round.state.status !== "ended"; step += 1) {
    now += 250;
    round.advance(now);
  }
  return { round, endedAt: now };
}

describe("the practice round (F35 AC 1)", () => {
  it("starts in the given phase: the first deadline is that phase's reset", () => {
    const round = createPracticeRound(options());
    expect(round.state.status).toBe("intro");
    round.start(T0);
    expect(round.state).toMatchObject({
      status: "running",
      deadlineMs: T0 + 30_000,
      resetS: 30,
      phaseKind: "FINAL",
    });
  });

  it("your bid resets the clock to the phase's reset (never shorter), and makes you the leader", () => {
    const round = createPracticeRound(options({ botCount: 0 }));
    round.start(T0);
    expect(round.bid(T0 + 10_000)).toBe("accepted");
    expect(round.state.deadlineMs).toBe(T0 + 40_000);
    expect(round.state.leader?.by).toBe(YOU);
    expect(round.state.myBidsLeft).toBe(9);
    expect(round.bid(T0 + 11_000)).toBe("leading"); // the real rule: no bid while leading
  });

  it("phases follow core-ts for the phases given: Last call's 0:10 from its fromS", () => {
    const round = createPracticeRound(
      options({
        phases: [
          { fromS: 0, resetS: 30, kind: "FINAL" },
          { fromS: 60, resetS: 10, kind: "LAST" },
        ],
        startAtS: 0,
        botCount: 0,
      }),
    );
    round.start(T0);
    round.bid(T0 + 25_000); // deadline T0 + 55 s
    expect(round.state.resetS).toBe(30);
    round.advance(T0 + 54_000);
    // A bot-free round: nobody else bids, so make the user not the leader by ending and checking the phase line only.
    expect(round.state.phaseKind).toBe("FINAL");
    const later = createPracticeRound(
      options({
        phases: [
          { fromS: 0, resetS: 30 },
          { fromS: 60, resetS: 10, kind: "LAST" },
        ],
        startAtS: 50,
        botCount: 0,
      }),
    );
    later.start(T0);
    later.advance(T0 + 11_000); // running time 61 s: Last call
    expect(later.state).toMatchObject({ phaseKind: "LAST", resetS: 10 });
    expect(later.bid(T0 + 12_000)).toBe("accepted");
    expect(later.state.deadlineMs).toBe(Math.max(T0 + 30_000, T0 + 12_000 + 10_000)); // never shortened
  });

  it("a bid at or after 0:00 is late, and the round ends there: won only if your bid was the last", () => {
    const round = createPracticeRound(options({ botCount: 0 }));
    round.start(T0);
    round.bid(T0 + 5_000); // deadline T0 + 35 s
    expect(round.bid(T0 + 35_000)).toBe("late");
    expect(round.state).toMatchObject({ status: "ended", won: true });
    const nobody = createPracticeRound(options({ botCount: 0 }));
    nobody.start(T0);
    nobody.advance(T0 + 30_000);
    expect(nobody.state).toMatchObject({ status: "ended", won: false });
  });

  it.each(Array.from({ length: 40 }, (_, seed) => seed))(
    "seed %i: bots never bid after 0:00, while leading or past the ladder; the round ends",
    (seed) => {
      const round = createPracticeRound(options({ seed, maxBids: 5 }));
      round.start(T0);
      const { endedAt } = runToEnd(round);
      expect(round.state.status).toBe("ended");
      expect(endedAt).toBeLessThan(T0 + 30 * 60_000);
      const bids = [...round.state.bids].reverse(); // oldest first
      let deadline = T0 + 30_000;
      let leader: string | null = null;
      const perBot = new Map<string, number>();
      for (const bid of bids) {
        expect(bid.atMs).toBeLessThan(deadline);
        expect(bid.by).not.toBe(leader);
        perBot.set(bid.by, (perBot.get(bid.by) ?? 0) + 1);
        expect(perBot.get(bid.by)).toBeLessThanOrEqual(5);
        deadline = Math.max(deadline, bid.atMs + 30_000);
        leader = bid.by;
      }
      expect(round.state.bids.every((bid) => bid.by !== YOU)).toBe(true);
    },
  );

  it.each(Array.from({ length: 30 }, (_, seed) => seed))(
    "seed %i, a ladder of one bid: each bot bids at most once",
    (seed) => {
      const round = createPracticeRound(options({ seed, maxBids: 1, botCount: 2 }));
      round.start(T0);
      runToEnd(round);
      const counts = new Map<string, number>();
      for (const bid of round.state.bids) counts.set(bid.by, (counts.get(bid.by) ?? 0) + 1);
      for (const count of counts.values()) expect(count).toBeLessThanOrEqual(1);
    },
  );

  it("the same seed gives the same round (and another seed another)", () => {
    const play = (seed: number) => {
      const round = createPracticeRound(options({ seed }));
      round.start(T0);
      round.advance(T0 + 4_000);
      round.bid(T0 + 4_000);
      runToEnd(round, T0 + 4_000);
      return round.state.bids.map((bid) => `${bid.by}@${bid.atMs}`);
    };
    expect(play(11)).toEqual(play(11));
    expect(play(11)).not.toEqual(play(12));
  });

  it("time never goes back: a later tick at an earlier time (the shared ticker lags a tap) changes nothing", () => {
    const round = createPracticeRound(options());
    round.start(T0 + 120); // the tap, between two ticks
    const started = { ...round.state };
    round.advance(T0); // the render's tick, 120 ms older
    expect(round.state.phaseKind).toBe("FINAL");
    expect(round.state.resetS).toBe(30);
    expect(round.state.deadlineMs).toBe(started.deadlineMs);
    expect(round.state.atMs).toBe(T0 + 120);
    round.bid(T0 + 1_000);
    round.advance(T0 + 900);
    expect(round.state.atMs).toBe(T0 + 1_000);
    expect(round.state.resetS).toBe(30);
  });

  it.each(Array.from({ length: 60 }, (_, i) => i))(
    "seed %i: a round you never bid in always has a bot's bid, and a bot leads at 0:00",
    (seed) => {
      const round = createPracticeRound(options({ seed }));
      round.start(T0);
      runToEnd(round);
      expect(round.state.bids.length).toBeGreaterThan(0);
      expect(round.state.leader?.bot).toBe(true);
      expect(round.state.won).toBe(false);
    },
  );

  it("bots are named Bot_1… and flagged as bots; you are never one", () => {
    const round = createPracticeRound(options({ botCount: 6, seed: 3 }));
    round.start(T0);
    runToEnd(round);
    for (const bid of round.state.bids) {
      expect(bid.by).toMatch(/^Bot_[1-6]$/);
      expect(bid.bot).toBe(true);
    }
  });
});
