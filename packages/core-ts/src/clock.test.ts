import { describe, expect, it } from "vitest";
import { int, readGolden } from "../test/golden";
import { PROPERTY_RUNS, seededRandom } from "../test/random";
import {
  elapsedMs,
  formatCountdown,
  hardStop,
  newDeadline,
  nextPhaseAt,
  phaseIndex,
  remainingMs,
  resetSeconds,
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
});

describe("clock_cases.csv", () => {
  it.each(clock.rows.map((row) => [row.case!, row] as const))("%s", (_, row) => {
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

describe("phase_cases.csv", () => {
  it.each(phaseCases.rows.map((row) => [row.elapsed_ms!, row] as const))(
    "elapsed %s ms",
    (_, row) => {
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

  it("never goes below zero", () => {
    expect(remainingMs({ deadlineMs: 60_000, clientNowMs: 70_000, serverOffsetMs: 0 })).toBe(0);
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

  it("rejects a non-integer duration", () => {
    expect(() => formatCountdown(0.5)).toThrow(RangeError);
  });
});

// drop-backend B02's properties, over seeded random drops.
describe("properties", () => {
  const random = seededRandom(20261120);
  const cases = Array.from({ length: PROPERTY_RUNS }, () => {
    const startedAtMs = random.int(0, 1_000_000_000);
    const pausedTotalMs = random.int(0, 3_600_000);
    const stop = hardStop({ startedAtMs, pausedTotalMs, maxDurationS: MAX_DURATION_S });
    const nowMs = random.int(startedAtMs + pausedTotalMs, stop);
    const currentDeadlineMs = random.int(nowMs, stop);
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

  it("a bid resets the clock by one of the phase resets", () => {
    for (const input of cases) {
      expect(resets).toContain(newDeadline(input).resetS);
    }
  });
});
