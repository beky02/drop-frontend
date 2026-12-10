import { describe, expect, it } from "vitest";
import { clockSteps } from "./clock-steps";

describe("clockSteps (F107 AC2: the reset steps from the drop's own phases)", () => {
  it("draws the board's five rows from the default phases: m:ss, the word by position, the dot by kind (FINAL red, as the room's clock)", () => {
    expect(
      clockSteps([
        { fromS: 0, resetS: 60, kind: "WARMUP" },
        { fromS: 600, resetS: 45, kind: "HEATING" },
        { fromS: 900, resetS: 30, kind: "HOT" },
        { fromS: 1200, resetS: 20, kind: "FINAL" },
        { fromS: 1500, resetS: 10, kind: "LAST" },
      ] as never),
    ).toEqual([
      { time: "1:00", word: "phaseFirst", tone: "grey" },
      { time: "0:45", word: "phaseSecond", tone: "grey" },
      { time: "0:30", word: "phaseThen", tone: "amber" },
      { time: "0:20", word: "phaseThen", tone: "red" },
      { time: "0:10", word: "phaseLast", tone: "red" },
    ]);
  });

  it("follows another drop's resets and kinds, never the board's sample", () => {
    expect(
      clockSteps([
        { resetS: 300, kind: "WARMUP" },
        { resetS: 90, kind: "HOT" },
        { resetS: 15, kind: "FINAL" },
      ]),
    ).toEqual([
      { time: "5:00", word: "phaseFirst", tone: "grey" },
      { time: "1:30", word: "phaseSecond", tone: "amber" },
      { time: "0:15", word: "phaseLast", tone: "red" },
    ]);
  });

  it("one phase is the first; a null kind (an old drop of 6–8 phases) is grey; none draws nothing", () => {
    expect(clockSteps([{ resetS: 30, kind: "FINAL" }])).toEqual([
      { time: "0:30", word: "phaseFirst", tone: "red" },
    ]);
    expect(
      clockSteps([
        { resetS: 60, kind: null },
        { resetS: 10, kind: null },
      ]),
    ).toEqual([
      { time: "1:00", word: "phaseFirst", tone: "grey" },
      { time: "0:10", word: "phaseLast", tone: "grey" },
    ]);
    expect(clockSteps([])).toEqual([]);
  });
});
