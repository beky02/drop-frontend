import { describe, expect, it } from "vitest";
import { TOPUP_PRESETS_SANTIM, chipFor, chipsWithin, topupLimit } from "./amounts";

describe("what one top-up may be (F07b plan D4)", () => {
  it("the limit is the server's room, at most ETB 1,000, and 0 below ETB 1", () => {
    expect(topupLimit(91500)).toBe(91500);
    expect(topupLimit(250000)).toBe(100000);
    expect(topupLimit(100)).toBe(100);
    expect(topupLimit(99)).toBe(0);
    expect(topupLimit(0)).toBe(0);
    // Not a room the contract allows: the server's 409 decides, so nothing is hidden.
    expect(topupLimit(Number.NaN)).toBe(100000);
    expect(topupLimit(undefined as unknown as number)).toBe(100000);
  });

  it("only the chips at or under the limit", () => {
    expect(chipsWithin(TOPUP_PRESETS_SANTIM, 100000)).toEqual([5000, 10000, 20000, 50000]);
    expect(chipsWithin(TOPUP_PRESETS_SANTIM, 25000)).toEqual([5000, 10000, 20000]);
    expect(chipsWithin(TOPUP_PRESETS_SANTIM, 10000)).toEqual([5000, 10000]);
    expect(chipsWithin(TOPUP_PRESETS_SANTIM, 4999)).toEqual([]);
  });

  it("the chip for a need: the smallest that covers it, else the largest; the smallest without one", () => {
    const chips = [5000, 10000, 20000, 50000];
    expect(chipFor(8500, chips)).toBe(10000);
    expect(chipFor(10000, chips)).toBe(10000);
    expect(chipFor(400, chips)).toBe(5000);
    expect(chipFor(90000, chips)).toBe(50000);
    expect(chipFor(undefined, chips)).toBe(5000);
    expect(chipFor(8500, [5000])).toBe(5000);
    expect(chipFor(8500, [])).toBeNull();
  });
});
