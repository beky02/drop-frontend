// F100b (request 029, 0.13.47): each bid's clock in the Winner page's log, "0:03 → 0:10". The time left when it came
// (`clockLeftMs`) and the clock after it, max(`clockLeftMs`, `resetS` × 1000), both as the live room's countdown reads
// (core-ts `formatCountdown`, rounded up); red at 0:01 or less; "—" (no clock) when either is null.
import { describe, expect, it } from "vitest";
import { bidClock, logHasClocks } from "./bid-clock";

describe("bidClock", () => {
  it("the time left, then the clock after the bid: the reset, as the room read it (rounded up)", () => {
    expect(bidClock({ clockLeftMs: 3412, resetS: 10 })).toEqual({
      left: "0:04",
      after: "0:10",
      red: false,
    });
    expect(bidClock({ clockLeftMs: 54_000, resetS: 60 })).toEqual({
      left: "0:54",
      after: "1:00",
      red: false,
    });
  });

  it("the clock after is max(clockLeftMs, resetS × 1000): a bid that didn't move the deadline keeps the clock it found", () => {
    // Soon after a step down to a shorter reset: 12.4 s left, the reset 10 s, the server's resetS the clock as it stood.
    expect(bidClock({ clockLeftMs: 12_400, resetS: 13 })).toMatchObject({
      left: "0:13",
      after: "0:13",
    });
    // Even with a resetS below the time left (the rule, not our sum): the clock after is never shorter than before.
    expect(bidClock({ clockLeftMs: 12_400, resetS: 10 })).toMatchObject({ after: "0:13" });
    expect(bidClock({ clockLeftMs: 150_000, resetS: 180 })).toMatchObject({
      left: "2:30",
      after: "3:00",
    });
  });

  it("red at 0:01 or less: 1000 ms and under (0:01, or 0:00 for a bid on the deadline), not 1001", () => {
    expect(bidClock({ clockLeftMs: 1001, resetS: 10 })).toMatchObject({ left: "0:02", red: false });
    expect(bidClock({ clockLeftMs: 1000, resetS: 10 })).toMatchObject({ left: "0:01", red: true });
    expect(bidClock({ clockLeftMs: 412, resetS: 10 })).toMatchObject({ left: "0:01", red: true });
    expect(bidClock({ clockLeftMs: 0, resetS: 10 })).toMatchObject({
      left: "0:00",
      after: "0:10",
      red: true,
    });
  });

  it("null when either member is null or absent (an old server), or not a whole number: the row shows —", () => {
    expect(bidClock({ clockLeftMs: null, resetS: 10 })).toBeNull();
    expect(bidClock({ clockLeftMs: 3412, resetS: null })).toBeNull();
    expect(bidClock({ clockLeftMs: null, resetS: null })).toBeNull();
    expect(bidClock({})).toBeNull();
    expect(bidClock({ clockLeftMs: 3412.5, resetS: 10 })).toBeNull();
    expect(bidClock({ clockLeftMs: -5, resetS: 10 })).toBeNull();
  });
});

describe("logHasClocks", () => {
  it("true when a loaded row carries the members (null counts: — ), false for an old server's rows or none", () => {
    expect(logHasClocks([{ clockLeftMs: null, resetS: null }])).toBe(true);
    expect(logHasClocks([{}, { clockLeftMs: 3412, resetS: 10 }])).toBe(true);
    expect(logHasClocks([{}, {}])).toBe(false);
    expect(logHasClocks([])).toBe(false);
  });
});
