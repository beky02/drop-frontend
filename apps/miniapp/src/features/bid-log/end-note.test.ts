// G5's end note (F31a plan D5, review L1–L2/Q3): literal cases over the golden default phases
// (clock_cases.csv: (0,300), (1200,180), (2100,60), (2700,30), (3600,10)).
import { describe, expect, it } from "vitest";
import { winningResetSeconds } from "./end-note";

const PHASES = [
  { fromS: 0, resetS: 300 },
  { fromS: 1200, resetS: 180 },
  { fromS: 2100, resetS: 60 },
  { fromS: 2700, resetS: 30 },
  { fromS: 3600, resetS: 10 },
];
const START = "2026-11-26T18:00:00.000Z";
const at = (seconds: number) => new Date(Date.parse(START) + seconds * 1000).toISOString();
/** A bid `bidS` after the start, the drop closed `quietS` later. */
const note = (bidS: number, quietS: number, phases = PHASES) =>
  winningResetSeconds({
    startAt: START,
    acceptedAt: at(bidS),
    closedAt: at(bidS + quietS),
    phases,
  });

describe("winningResetSeconds", () => {
  it("the phase the bid was in, from the start", () => {
    expect(note(60, 300)).toBe(300);
    expect(note(1500, 180)).toBe(180);
    expect(note(2400, 60)).toBe(60);
    expect(note(3000, 30)).toBe(30);
    expect(note(4000, 10)).toBe(10);
  });

  it("a phase starts on its boundary; a millisecond before is the earlier phase", () => {
    expect(note(1200, 180)).toBe(180);
    expect(
      winningResetSeconds({
        startAt: START,
        acceptedAt: new Date(Date.parse(START) + 1_199_999).toISOString(),
        closedAt: at(1500),
        phases: PHASES,
      }),
    ).toBe(300);
  });

  it("a bid before the start counts as the first phase (elapsed clamped to 0)", () => {
    expect(note(-30, 300)).toBe(300);
  });

  it("null when the drop closed sooner after the bid than that reset (a pause or a late start moved the phase)", () => {
    expect(note(3000, 29)).toBeNull();
    // Longer is fine: a pause after the bid stretches the silence.
    expect(note(3000, 600)).toBe(30);
  });

  it("null without a close, with times that aren't dates, or without phases", () => {
    expect(
      winningResetSeconds({ startAt: START, acceptedAt: at(60), closedAt: null, phases: PHASES }),
    ).toBeNull();
    expect(
      winningResetSeconds({
        startAt: "not a date",
        acceptedAt: at(60),
        closedAt: at(400),
        phases: PHASES,
      }),
    ).toBeNull();
    expect(note(60, 300, [])).toBeNull();
  });
});
