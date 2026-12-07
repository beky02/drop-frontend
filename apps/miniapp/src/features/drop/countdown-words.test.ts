import { describe, expect, it } from "vitest";
import { barWords, chipWords } from "./countdown-words";

const S = 1000;
const M = 60 * S;
const H = 60 * M;
const D = 24 * H;

describe("the chip's and the bar's countdown words (F90 plan D9)", () => {
  it("from a day: the chip days and hours, the bar days, hours and minutes (the kit board's 6d 5h, 6d 5h 14m)", () => {
    const ms = 6 * D + 5 * H + 14 * M + 30 * S;
    expect(chipWords(ms)).toEqual({ kind: "days", d: 6, h: 5, m: 14 });
    expect(barWords(ms)).toEqual({ kind: "days", d: 6, h: 5, m: 14 });
  });

  it("under a day: the chip hours and minutes, the bar the clock (the TV board's 5h 14m, 5:14:30)", () => {
    const ms = 5 * H + 14 * M + 30 * S;
    expect(chipWords(ms)).toEqual({ kind: "hours", h: 5, m: 14 });
    expect(barWords(ms)).toEqual({ kind: "clock", clock: "5:14:30" });
  });

  it("under an hour: both the clock", () => {
    expect(chipWords(14 * M + 30 * S)).toEqual({ kind: "clock", clock: "14:30" });
    expect(barWords(14 * M + 30 * S)).toEqual({ kind: "clock", clock: "14:30" });
  });

  it("rounds up to the second like every clock, and reads 0:00 only at the end", () => {
    expect(barWords(5 * H + 14 * M + 29 * S + 1)).toEqual({ kind: "clock", clock: "5:14:30" });
    expect(chipWords(0)).toEqual({ kind: "clock", clock: "0:00" });
    expect(chipWords(-5 * S)).toEqual({ kind: "clock", clock: "0:00" });
  });

  it("one day exactly is days, with no hours", () => {
    expect(chipWords(D)).toEqual({ kind: "days", d: 1, h: 0, m: 0 });
  });
});

describe("the when card's four boxes (F90)", () => {
  it("days, hours, minutes and seconds from core-ts's parts, rounded up like every clock", async () => {
    const { split } = await import("./countdown-words");
    expect(split(6 * D + 5 * H + 14 * M + 29 * S + 1)).toMatchObject({
      days: 6,
      hours: 5,
      minutes: 14,
      seconds: 30,
    });
    expect(split(14 * M + 30 * S)).toMatchObject({ days: 0, hours: 0, minutes: 14, seconds: 30 });
    expect(split(0)).toMatchObject({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });
});
