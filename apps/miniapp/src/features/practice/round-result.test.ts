// F110 review L1, L3 (Q5): a finished round's figures for Done, on the real engine with exact times (a tap between two
// ticks, the deadline between two ticks), and the button once the clock has run out. Seeds as the room's tests: seed 2,
// nobody answers your first bid; seed 3, two bots answer it and one wins.
import { createPracticeRound } from "@drop/practice";
import { describe, expect, it } from "vitest";
import { FALLBACK_TERMS, startOf } from "./practice-terms";
import { playerOf } from "./round-parts";
import { resultOf } from "./use-practice-round";

const T = 1_000_000;

/** A round as the hook makes it (use-practice-round.ts: 3–6 bots by seed, from Final, the bundled terms). */
function made(seed: number) {
  const { phases, maxBids } = FALLBACK_TERMS;
  const round = createPracticeRound({
    phases,
    maxBids,
    startAtS: startOf(phases),
    botCount: 3 + (seed % 4),
    seed,
  });
  return { round, maxBids };
}

describe("a finished round's figures (resultOf)", () => {
  it("a win: Start and the bid between ticks; from Start to the deadline, not to the tick that saw the end", () => {
    const { round, maxBids } = made(2);
    expect(resultOf({ round, maxBids, startedAtMs: null })).toBeNull(); // the intro's round
    round.start(T + 130);
    round.advance(T + 1000);
    expect(round.bid(T + 1130)).toBe("accepted");
    round.advance(T + 31_000);
    expect(resultOf({ round, maxBids, startedAtMs: T + 130 })).toBeNull(); // still running
    round.advance(T + 31_250); // the deadline (T + 31,130) fell between two ticks
    expect(resultOf({ round, maxBids, startedAtMs: T + 130 })).toEqual({
      won: true,
      bids: 1,
      seconds: 31,
    });
  });

  it("a bot's win: your one bid, and the round to the last bot's deadline", () => {
    const { round, maxBids } = made(3);
    round.start(T + 130);
    round.advance(T + 1000);
    round.bid(T + 1130);
    round.advance(T + 90_000);
    expect(round.state.status).toBe("ended");
    expect(resultOf({ round, maxBids, startedAtMs: T + 130 })).toEqual({
      won: false,
      bids: 1,
      seconds: 50,
    });
  });
});

describe("the button once the clock has run out (playerOf)", () => {
  it("off, whoever won, with no tone (never a live Bid at 0:00)", () => {
    for (const seed of [2, 3]) {
      const { round, maxBids } = made(seed);
      round.start(T);
      round.bid(T + 1000);
      round.advance(T + 90_000);
      expect(playerOf(round.state, maxBids)).toEqual({ button: { state: "ended" }, tone: null });
    }
  });
});
