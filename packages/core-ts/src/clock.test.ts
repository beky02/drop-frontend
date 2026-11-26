import { describe, expect, it } from "vitest";
import { eachGoldenRow, int, readGolden } from "../test/golden";
import { PROPERTY_RUNS, seededRandom } from "../test/random";
import {
  agoParts,
  countdownParts,
  elapsedMs,
  formatCountdown,
  hardStop,
  newDeadline,
  nextPhaseAt,
  phaseIndex,
  remainingMs,
  resetSeconds,
  serverNowMs,
  type Phase,
} from "./clock";

// The parameters live in the CSV's `#` line, e.g.
// `# phases=[(0,300),(1200,180),(2100,60),(2700,30)] max_duration_s=10800; new=…`. Parsed strictly: a changed
// comment fails here instead of testing against stale constants.
function parseClockParams(comment: string | null): { phases: Phase[]; maxDurationS: number } {
  const phasesMatch = comment?.match(/phases=\[((?:\(\d+,\d+\),?)+)\]/);
  const maxMatch = comment?.match(/max_duration_s=(\d+)/);
  if (!phasesMatch?.[1] || !maxMatch?.[1]) {
    throw new Error(`clock_cases.csv parameters changed: ${comment}`);
  }
  const phases = [...phasesMatch[1].matchAll(/\((\d+),(\d+)\)/g)].map(([, fromS, resetS]) => ({
    fromS: int(fromS),
    resetS: int(resetS),
  }));
  return { phases, maxDurationS: int(maxMatch[1]) };
}

const clock = readGolden("clock_cases.csv", [
  "case",
  "started_at_ms",
  "paused_total_ms",
  "current_deadline_ms",
  "now_ms",
  "expected_reset_s",
  "expected_new_deadline_ms",
  "note",
]);
const { phases: PHASES, maxDurationS: MAX_DURATION_S } = parseClockParams(clock.comment);

// phase_cases.csv says only "phase index and reset by elapsed ms": it uses the same default phases (TDD §5.1).
const phaseCases = readGolden("phase_cases.csv", [
  "elapsed_ms",
  "expected_phase_index",
  "expected_reset_s",
]);

describe("golden parameters", () => {
  it("reads the default phases and the 3 h safety stop from clock_cases.csv", () => {
    expect(PHASES).toEqual([
      { fromS: 0, resetS: 300 },
      { fromS: 1200, resetS: 180 },
      { fromS: 2100, resetS: 60 },
      { fromS: 2700, resetS: 30 },
    ]);
    expect(MAX_DURATION_S).toBe(10800);
  });

  // phase_cases.csv names no phases: pin its comment, so a change there (its own phases) fails here.
  it("phase_cases.csv still says it uses the default phases", () => {
    expect(phaseCases.comment).toBe(
      "# phase index and reset by elapsed ms (pauses already excluded)",
    );
  });
});

describe("clock_cases.csv", () => {
  eachGoldenRow(clock, { labels: ["case", "note"], title: (row) => row.case! }, (row) => {
    const input = {
      startedAtMs: int(row.started_at_ms),
      pausedTotalMs: int(row.paused_total_ms),
      currentDeadlineMs: int(row.current_deadline_ms),
      nowMs: int(row.now_ms),
      phases: PHASES,
      maxDurationS: MAX_DURATION_S,
    };
    expect(newDeadline(input)).toEqual({
      resetS: int(row.expected_reset_s),
      deadlineMs: int(row.expected_new_deadline_ms),
    });
    expect(resetSeconds(elapsedMs(input), PHASES)).toBe(int(row.expected_reset_s));
  });
});

describe("newDeadline without a hard stop (contract 0.13.0: maxDurationS may be null until F37 drops the clamp)", () => {
  eachGoldenRow(
    clock,
    { labels: ["case", "note"], title: (row) => `${row.case!}, maxDurationS null` },
    (row) => {
      const input = {
        startedAtMs: int(row.started_at_ms),
        pausedTotalMs: int(row.paused_total_ms),
        currentDeadlineMs: int(row.current_deadline_ms),
        nowMs: int(row.now_ms),
        phases: PHASES,
      };
      const unclamped = Math.max(
        input.currentDeadlineMs,
        input.nowMs + int(row.expected_reset_s) * 1000,
      );
      // The golden deadline is the clamped one: without the clamp it is the same, or later where the hard stop capped.
      const golden = int(row.expected_new_deadline_ms);
      expect(unclamped).toBeGreaterThanOrEqual(golden);
      for (const maxDurationS of [null, undefined]) {
        expect(newDeadline({ ...input, maxDurationS })).toEqual({
          resetS: int(row.expected_reset_s),
          deadlineMs: unclamped,
        });
      }
    },
  );

  it("never clamps, however long the drop has run", () => {
    const input = { startedAtMs: 0, pausedTotalMs: 0, phases: PHASES, maxDurationS: null };
    const late = 100 * 3600 * 1000; // 100 h in
    const last = PHASES.at(-1)!.resetS * 1000;
    expect(newDeadline({ ...input, currentDeadlineMs: late, nowMs: late - 1 }).deadlineMs).toBe(
      late - 1 + last,
    );
  });
});

describe("phase_cases.csv", () => {
  eachGoldenRow(
    phaseCases,
    { labels: [], title: (row) => `elapsed ${row.elapsed_ms} ms` },
    (row) => {
      expect(phaseIndex(int(row.elapsed_ms), PHASES)).toBe(int(row.expected_phase_index));
      expect(resetSeconds(int(row.elapsed_ms), PHASES)).toBe(int(row.expected_reset_s));
    },
  );
});

describe("elapsedMs and hardStop", () => {
  it("leave paused time out of the elapsed time and add it to the hard stop", () => {
    expect(elapsedMs({ startedAtMs: 1_000, pausedTotalMs: 300_000, nowMs: 1_401_000 })).toBe(
      1_100_000,
    );
    expect(hardStop({ startedAtMs: 1_000, pausedTotalMs: 600_000, maxDurationS: 10800 })).toBe(
      11_401_000,
    );
  });
});

describe("phaseIndex", () => {
  it("is the first phase before the start (negative elapsed from clock skew)", () => {
    expect(phaseIndex(-5_000, PHASES)).toBe(0);
    expect(resetSeconds(-5_000, PHASES)).toBe(300);
  });

  it("rejects phases that are empty or out of order", () => {
    expect(() => phaseIndex(0, [])).toThrow(RangeError);
    expect(() =>
      phaseIndex(0, [
        { fromS: 1200, resetS: 180 },
        { fromS: 0, resetS: 300 },
      ]),
    ).toThrow(RangeError);
  });

  it("rejects a non-integer elapsed time", () => {
    expect(() => phaseIndex(1.5, PHASES)).toThrow(RangeError);
    expect(() => phaseIndex(Number.NaN, PHASES)).toThrow(RangeError);
  });
});

describe("nextPhaseAt", () => {
  const base = { startedAtMs: 10_000, pausedTotalMs: 0, phases: PHASES };

  it("is the absolute time the next phase starts", () => {
    expect(nextPhaseAt({ ...base, nowMs: 10_000 })).toBe(10_000 + 1_200_000);
    expect(nextPhaseAt({ ...base, nowMs: 10_000 + 1_200_000 })).toBe(10_000 + 2_100_000);
  });

  it("moves later by the paused time", () => {
    expect(nextPhaseAt({ ...base, pausedTotalMs: 300_000, nowMs: 1_400_000 })).toBe(
      10_000 + 300_000 + 1_200_000,
    );
  });

  it("before the start, is the second phase's start", () => {
    expect(nextPhaseAt({ ...base, nowMs: 5_000 })).toBe(10_000 + 1_200_000);
  });

  it("is null in the last phase", () => {
    expect(nextPhaseAt({ ...base, nowMs: 10_000 + 2_700_000 })).toBeNull();
  });
});

describe("remainingMs", () => {
  it("is the deadline minus the client clock corrected by the server offset (TDD §6.3)", () => {
    expect(remainingMs({ deadlineMs: 60_000, clientNowMs: 10_000, serverOffsetMs: 2_000 })).toBe(
      48_000,
    );
    expect(remainingMs({ deadlineMs: 60_000, clientNowMs: 10_000, serverOffsetMs: -2_000 })).toBe(
      52_000,
    );
  });

  it("never goes below zero, and is 0 exactly at the deadline", () => {
    expect(remainingMs({ deadlineMs: 60_000, clientNowMs: 70_000, serverOffsetMs: 0 })).toBe(0);
    expect(remainingMs({ deadlineMs: 60_000, clientNowMs: 58_000, serverOffsetMs: 2_000 })).toBe(0);
  });

  it("rejects a fractional offset (round the estimate: half an RTT can be .5)", () => {
    expect(() =>
      remainingMs({ deadlineMs: 60_000, clientNowMs: 10_000, serverOffsetMs: 1500.5 }),
    ).toThrow(RangeError);
  });
});

describe("serverNowMs", () => {
  it("is the client clock corrected by the server offset — the `nowMs` every other clock function takes", () => {
    expect(serverNowMs({ clientNowMs: 1_198_000, serverOffsetMs: 2_000 })).toBe(1_200_000);
    expect(serverNowMs({ clientNowMs: 1_198_000, serverOffsetMs: -2_000 })).toBe(1_196_000);
  });

  it("rejects a fractional offset", () => {
    expect(() => serverNowMs({ clientNowMs: 0, serverOffsetMs: 0.5 })).toThrow(RangeError);
  });
});

describe("formatCountdown", () => {
  it("rounds up to the second, so a 30 s reset reads 0:30 and 0:00 means the deadline passed", () => {
    expect(formatCountdown(52_000)).toBe("0:52");
    expect(formatCountdown(30_000)).toBe("0:30");
    expect(formatCountdown(29_999)).toBe("0:30");
    expect(formatCountdown(29_000)).toBe("0:29");
    expect(formatCountdown(1)).toBe("0:01");
    expect(formatCountdown(0)).toBe("0:00");
    expect(formatCountdown(-400)).toBe("0:00");
  });

  it("shows minutes up to an hour, then hours", () => {
    expect(formatCountdown(300_000)).toBe("5:00");
    expect(formatCountdown(3_599_000)).toBe("59:59");
    expect(formatCountdown(3_600_000)).toBe("1:00:00");
    expect(formatCountdown(18_870_000)).toBe("5:14:30");
  });

  it("rounds up across a minute and an hour", () => {
    expect(formatCountdown(59_001)).toBe("1:00");
    expect(formatCountdown(3_599_001)).toBe("1:00:00");
  });

  it("rejects a non-integer duration", () => {
    expect(() => formatCountdown(0.5)).toThrow(RangeError);
  });
});

describe("countdownParts", () => {
  const DAY = 86_400_000;

  it("under a day it is formatCountdown with no days", () => {
    expect(countdownParts(0)).toEqual({ days: 0, clock: "0:00" });
    expect(countdownParts(-400)).toEqual({ days: 0, clock: "0:00" });
    expect(countdownParts(42_000)).toEqual({ days: 0, clock: "0:42" });
    expect(countdownParts(3_599_000)).toEqual({ days: 0, clock: "59:59" });
    expect(countdownParts(DAY - 1_000)).toEqual({ days: 0, clock: "23:59:59" });
  });

  it("from a day on, whole days and the rest as h:mm:ss, hours always shown", () => {
    expect(countdownParts(DAY)).toEqual({ days: 1, clock: "0:00:00" });
    expect(countdownParts(7 * DAY - 1_000)).toEqual({ days: 6, clock: "23:59:59" });
    // Five minutes past six days: never "6 days 5:00", which reads as five minutes.
    expect(countdownParts(6 * DAY + 300_000)).toEqual({ days: 6, clock: "0:05:00" });
    expect(countdownParts(30 * DAY)).toEqual({ days: 30, clock: "0:00:00" });
    expect(countdownParts(183 * DAY + 3_723_000)).toEqual({ days: 183, clock: "1:02:03" });
  });

  it("rounds up to the second like formatCountdown, across the day boundary too", () => {
    expect(countdownParts(1)).toEqual({ days: 0, clock: "0:01" });
    expect(countdownParts(DAY - 999)).toEqual({ days: 1, clock: "0:00:00" });
    expect(countdownParts(DAY + 1)).toEqual({ days: 1, clock: "0:00:01" });
  });

  it("rejects a non-integer duration", () => {
    expect(() => countdownParts(0.5)).toThrow(RangeError);
  });
});

// drop-backend B02's properties, over seeded random drops. Three regimes, so each branch of
// min(max(current, now + reset), hardStop) is hit often: the current deadline anywhere up to the stop (mostly kept),
// sooner than any reset (extended), and now closer to the stop than any reset (capped).
describe("properties", () => {
  const random = seededRandom(20261120);
  const maxResetMs = Math.max(...PHASES.map((phase) => phase.resetS)) * 1000;
  // Every reset is at least this long, so a deadline within it of now is always extended, and a now within it of
  // the stop is always capped.
  const minResetMs = Math.min(...PHASES.map((phase) => phase.resetS)) * 1000;
  const cases = Array.from({ length: PROPERTY_RUNS }, (_, run) => {
    const startedAtMs = random.int(0, 1_000_000_000);
    const pausedTotalMs = random.int(0, 3_600_000);
    const stop = hardStop({ startedAtMs, pausedTotalMs, maxDurationS: MAX_DURATION_S });
    const regime = run % 3;
    const nowMs =
      regime === 2
        ? random.int(stop - minResetMs + 1, stop)
        : random.int(startedAtMs + pausedTotalMs, stop - 2 * maxResetMs);
    const currentDeadlineMs =
      regime === 1 ? random.int(nowMs, nowMs + minResetMs - 1) : random.int(nowMs, stop);
    return {
      startedAtMs,
      pausedTotalMs,
      currentDeadlineMs,
      nowMs,
      phases: PHASES,
      maxDurationS: MAX_DURATION_S,
    };
  });
  const resets = PHASES.map((phase) => phase.resetS);

  it("covers every branch: kept, extended and capped deadlines", () => {
    const outcomes = { kept: 0, extended: 0, capped: 0 };
    for (const input of cases) {
      const { resetS, deadlineMs } = newDeadline(input);
      const extended = input.nowMs + resetS * 1000;
      if (
        deadlineMs === hardStop(input) &&
        Math.max(input.currentDeadlineMs, extended) > deadlineMs
      ) {
        outcomes.capped++;
      } else if (deadlineMs === input.currentDeadlineMs) {
        outcomes.kept++;
      } else {
        outcomes.extended++;
      }
    }
    expect(outcomes.kept).toBeGreaterThanOrEqual(50);
    expect(outcomes.extended).toBeGreaterThanOrEqual(50);
    expect(outcomes.capped).toBeGreaterThanOrEqual(50);
  });

  it("a bid never shortens the deadline", () => {
    for (const input of cases) {
      expect(newDeadline(input).deadlineMs).toBeGreaterThanOrEqual(input.currentDeadlineMs);
    }
  });

  it("a bid never passes the hard stop", () => {
    for (const input of cases) {
      expect(newDeadline(input).deadlineMs).toBeLessThanOrEqual(hardStop(input));
    }
  });

  it("a bid gives at least the reset, unless the hard stop comes first", () => {
    for (const input of cases) {
      const { resetS, deadlineMs } = newDeadline(input);
      expect(deadlineMs).toBeGreaterThanOrEqual(
        Math.min(input.nowMs + resetS * 1000, hardStop(input)),
      );
    }
  });

  it("a bid resets the clock by the reset of the phase it lands in", () => {
    for (const input of cases) {
      const elapsed = input.nowMs - input.startedAtMs - input.pausedTotalMs;
      const phase = PHASES.findLast((p) => elapsed >= p.fromS * 1000)!;
      expect(resets).toContain(newDeadline(input).resetS);
      expect(newDeadline(input).resetS).toBe(phase.resetS);
    }
  });
});

describe("agoParts", () => {
  const at = { atMs: 1_000_000, serverOffsetMs: 0 };

  it("whole seconds since a server time, with the offset applied", () => {
    expect(agoParts({ ...at, clientNowMs: 1_000_000 })).toEqual({ minutes: 0, seconds: 0 });
    expect(agoParts({ ...at, clientNowMs: 1_006_999 })).toEqual({ minutes: 0, seconds: 6 });
    // The server is 3 s ahead of the phone: 3 s on the phone are 6 s on the server.
    expect(agoParts({ atMs: 1_000_000, clientNowMs: 1_003_000, serverOffsetMs: 3_000 })).toEqual({
      minutes: 0,
      seconds: 6,
    });
  });

  it("from a minute on, whole minutes and the seconds past them", () => {
    expect(agoParts({ ...at, clientNowMs: 1_059_999 })).toEqual({ minutes: 0, seconds: 59 });
    expect(agoParts({ ...at, clientNowMs: 1_060_000 })).toEqual({ minutes: 1, seconds: 0 });
    expect(agoParts({ ...at, clientNowMs: 1_000_000 + 245_400 })).toEqual({
      minutes: 4,
      seconds: 5,
    });
  });

  it("never below zero: a time slightly ahead of our estimate of the server clock is now", () => {
    expect(agoParts({ ...at, clientNowMs: 999_850 })).toEqual({ minutes: 0, seconds: 0 });
  });

  it("refuses times that aren't integer ms", () => {
    expect(() => agoParts({ atMs: 1.5, clientNowMs: 0, serverOffsetMs: 0 })).toThrow(RangeError);
    expect(() => agoParts({ atMs: 0, clientNowMs: 0, serverOffsetMs: 0.5 })).toThrow(RangeError);
  });
});
