import { describe, expect, it } from "vitest";
import { clockSteps, firstReset } from "./clock-steps";
import { FALLBACK_TERMS } from "./practice-terms";

describe("the practice pages' clock words (F110 plan D1)", () => {
  it("the default drop's five phases: 5:00, then 3:00, 1:00, 0:30, then 0:10 (never the board's 1:00 sample)", () => {
    expect(clockSteps(FALLBACK_TERMS.phases)).toEqual({
      first: "5:00",
      rest: ["3:00", "1:00", "0:30"],
      last: "0:10",
    });
    expect(firstReset(FALLBACK_TERMS.phases)).toBe("5:00");
  });

  it("the board's own phases read as the board", () => {
    const board = [60, 45, 30, 20, 10].map((resetS, i) => ({ resetS, fromS: i * 600 }));
    expect(clockSteps(board)).toEqual({
      first: "1:00",
      rest: ["0:45", "0:30", "0:20"],
      last: "0:10",
    });
  });

  it("no numbers without an answer, with too few phases, or when a reset doesn't get shorter", () => {
    expect(clockSteps(null)).toBeNull();
    expect(firstReset(undefined)).toBeNull();
    expect(clockSteps([{ resetS: 60 }, { resetS: 10 }])).toBeNull();
    expect(firstReset([{ resetS: 60 }, { resetS: 10 }])).toBe("1:00");
    expect(firstReset([{ resetS: 60 }])).toBeNull();
    expect(clockSteps([{ resetS: 60 }, { resetS: 60 }, { resetS: 10 }])).toBeNull();
    expect(firstReset([{ resetS: 10 }, { resetS: 30 }])).toBeNull();
    expect(clockSteps([{ resetS: 60 }, { resetS: 30 }, { resetS: 0 }])).toBeNull();
  });
});
