import { describe, expect, it } from "vitest";
import { eachGoldenRow, int, readGolden } from "../test/golden";
import { PROPERTY_RUNS, seededRandom } from "../test/random";
import {
  agoParts,
  countdownParts,
  elapsedMs,
  formatCountdown,
  newDeadline,
  nextPhaseAt,
  phaseIndex,
  remainingMs,
  resetSeconds,
  serverNowMs,
  type Phase,
} from "./clock";

/**
 * The phases in a golden file's `#` line, read strictly: exactly `# phases=[(0,300),…] <rest>`, where `rest` is the
 * text the file is known to carry (0.13.11, B26a: no hard stop, no `max_duration_s=`). A changed comment fails here
 * instead of testing against stale constants.
 */
function parsePhases(comment: string | null, rest: string, file: string): Phase[] {
  const match = comment?.match(/^# phases=\[((?:\(\d+,\d+\),?)+)\] (.*)$/);
  if (!match?.[1] || match[2] !== rest) {
    throw new Error(`${file} parameters changed: ${comment}`);
  }
  return [...match[1].matchAll(/\((\d+),(\d+)\)/g)].map(([, fromS, resetS]) => ({
    fromS: int(fromS),
    resetS: int(resetS),
  }));
}
const CLOCK_REST = "no hard stop; new=max(cur,now+reset)";
const PHASE_REST = "phase index and reset by elapsed ms (pauses already excluded)";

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
const PHASES = parsePhases(clock.comment, CLOCK_REST, "clock_cases.csv");

const phaseCases = readGolden("phase_cases.csv", [
  "elapsed_ms",
  "expected_phase_index",
  "expected_reset_s",
]);

/** The default phases (0.13.11): Warm-up 5:00, Heating 3:00, Hot 1:00, Final 0:30, Last call 0:10 from 60 min. */
const DEFAULT_PHASES = [
  { fromS: 0, resetS: 300 },
  { fromS: 1200, resetS: 180 },
  { fromS: 2100, resetS: 60 },
  { fromS: 2700, resetS: 30 },
  { fromS: 3600, resetS: 10 },
];
const LAST_FROM_MS = 3_600_000;
const LAST_RESET_MS = 10_000;

describe("golden parameters", () => {
  it("reads the five default phases from clock_cases.csv, Last call 0:10 from 60 min, and no hard stop", () => {
    expect(PHASES).toEqual(DEFAULT_PHASES);
  });

  it("phase_cases.csv names the same phases", () => {
    expect(parsePhases(phaseCases.comment, PHASE_REST, "phase_cases.csv")).toEqual(PHASES);
  });

  // F37 AC 2: a changed parameter comment fails rather than testing against stale constants.
  it("the parameter comment is read strictly: a hard stop, other text or no phases fails", () => {
    const phases = "phases=[(0,300),(1200,180),(2100,60),(2700,30),(3600,10)]";
    expect(parsePhases(`# ${phases} ${CLOCK_REST}`, CLOCK_REST, "x")).toEqual(DEFAULT_PHASES);
    for (const comment of [
      // 0.13.10's header: the 3 h safety stop.
      "# phases=[(0,300),(1200,180),(2100,60),(2700,30)] max_duration_s=10800; new=min(max(cur,now+reset),hard_stop)",
      `# ${phases} max_duration_s=10800 ${CLOCK_REST}`,
      `# ${phases} ${CLOCK_REST} max_duration_s=10800`,
      `# ${CLOCK_REST}`,
      null,
    ]) {
      expect(() => parsePhases(comment, CLOCK_REST, "x"), String(comment)).toThrow(
        /parameters changed/,
      );
    }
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
    };
    expect(newDeadline(input)).toEqual({
      resetS: int(row.expected_reset_s),
      deadlineMs: int(row.expected_new_deadline_ms),
    });
    expect(resetSeconds(elapsedMs(input), PHASES)).toBe(int(row.expected_reset_s));
  });

  // drop-backend's new_deadline raises on `now >= current` (the bid is TOO_LATE and must be refused first): the
  // practice engine can't revive a finished drop with a late timer (review L1).
  it("refuses a bid at or after the deadline, as drop-backend's new_deadline does", () => {
    const input = { startedAtMs: 0, pausedTotalMs: 0, phases: PHASES, currentDeadlineMs: 300_000 };
    expect(() => newDeadline({ ...input, nowMs: 300_000 })).toThrow(/TOO_LATE/);
    expect(() => newDeadline({ ...input, nowMs: 300_200 })).toThrow(RangeError);
    expect(newDeadline({ ...input, nowMs: 299_999 })).toEqual({ resetS: 300, deadlineMs: 599_999 });
  });

  it("never clamps, however long the drop has run (no hard stop, O4)", () => {
    const input = { startedAtMs: 0, pausedTotalMs: 0, phases: PHASES };
    const late = 100 * 3600 * 1000; // 100 h in
    expect(newDeadline({ ...input, currentDeadlineMs: late, nowMs: late - 1 }).deadlineMs).toBe(
      late - 1 + LAST_RESET_MS,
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

describe("elapsedMs", () => {
  it("leaves paused time out of the elapsed time", () => {
    expect(elapsedMs({ startedAtMs: 1_000, pausedTotalMs: 300_000, nowMs: 1_401_000 })).toBe(
      1_100_000,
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

  it("is Last call's start in Final, and null in Last call", () => {
    expect(nextPhaseAt({ ...base, nowMs: 10_000 + 2_700_000 })).toBe(10_000 + LAST_FROM_MS);
    expect(nextPhaseAt({ ...base, nowMs: 10_000 + LAST_FROM_MS })).toBeNull();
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

// drop-backend B02's properties, over seeded random drops, past the old 3 h stop (0.13.11: no hard stop). Three
// regimes, so each branch of max(current, now + reset) is hit often and Last call too: the current deadline anywhere
// within the longest reset (mostly kept), sooner than any reset (extended), and a bid in Last call.
describe("properties", () => {
  const random = seededRandom(20261128);
  const maxResetMs = Math.max(...PHASES.map((phase) => phase.resetS)) * 1000;
  // Every reset is at least this long, so a deadline within it of now is always extended.
  const minResetMs = Math.min(...PHASES.map((phase) => phase.resetS)) * 1000;
  const SIX_HOURS_MS = 6 * 3600 * 1000;
  const cases = Array.from({ length: PROPERTY_RUNS }, (_, run) => {
    const startedAtMs = random.int(0, 1_000_000_000);
    const pausedTotalMs = random.int(0, 3_600_000);
    const zero = startedAtMs + pausedTotalMs;
    const regime = run % 3;
    const nowMs =
      regime === 2
        ? random.int(zero + LAST_FROM_MS, zero + SIX_HOURS_MS)
        : random.int(zero, zero + SIX_HOURS_MS);
    const currentDeadlineMs =
      regime === 1
        ? random.int(nowMs + 1, nowMs + minResetMs - 1)
        : random.int(nowMs + 1, nowMs + maxResetMs);
    return { startedAtMs, pausedTotalMs, currentDeadlineMs, nowMs, phases: PHASES };
  });
  const resetOf = (input: (typeof cases)[number]) => {
    const elapsed = input.nowMs - input.startedAtMs - input.pausedTotalMs;
    return PHASES.findLast((p) => elapsed >= p.fromS * 1000)!.resetS;
  };
  const inLastCall = (input: (typeof cases)[number]) =>
    input.nowMs - input.startedAtMs - input.pausedTotalMs >= LAST_FROM_MS;

  it("covers every branch: kept and extended deadlines, Last call, and runs past the old 3 h stop", () => {
    const outcomes = { kept: 0, extended: 0, lastCall: 0, lastCallReset: 0, pastOldStop: 0 };
    for (const input of cases) {
      const { deadlineMs } = newDeadline(input);
      if (deadlineMs === input.currentDeadlineMs) outcomes.kept++;
      else outcomes.extended++;
      if (inLastCall(input)) outcomes.lastCall++;
      // Last call setting 0:10 (not keeping a later deadline): the branch AC 3's "now + 10 s" checks (review L2).
      if (inLastCall(input) && deadlineMs === input.nowMs + LAST_RESET_MS) outcomes.lastCallReset++;
      if (input.nowMs - input.startedAtMs - input.pausedTotalMs > 10_800_000)
        outcomes.pastOldStop++;
    }
    for (const [outcome, count] of Object.entries(outcomes)) {
      expect(count, outcome).toBeGreaterThanOrEqual(50);
    }
  });

  it("a bid never shortens the deadline", () => {
    for (const input of cases) {
      expect(newDeadline(input).deadlineMs).toBeGreaterThanOrEqual(input.currentDeadlineMs);
    }
  });

  it("a bid always gives at least the reset of the phase it lands in (no cap)", () => {
    for (const input of cases) {
      expect(newDeadline(input).deadlineMs).toBeGreaterThanOrEqual(
        input.nowMs + resetOf(input) * 1000,
      );
    }
  });

  it("a bid resets the clock by the reset of the phase it lands in", () => {
    for (const input of cases) {
      expect(newDeadline(input).resetS).toBe(resetOf(input));
    }
  });

  it("in Last call the deadline is max(current, now + 10 s): at most now + 10 s whenever the current one is", () => {
    for (const input of cases.filter(inLastCall)) {
      const { resetS, deadlineMs } = newDeadline(input);
      expect(resetS).toBe(10);
      expect(deadlineMs).toBe(Math.max(input.currentDeadlineMs, input.nowMs + LAST_RESET_MS));
      if (input.currentDeadlineMs <= input.nowMs + LAST_RESET_MS) {
        expect(deadlineMs).toBe(input.nowMs + LAST_RESET_MS);
      }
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
