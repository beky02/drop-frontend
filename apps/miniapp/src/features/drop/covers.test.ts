import { describe, expect, it } from "vitest";
import { bidsCovered } from "./covers";

// The default drop: ETB 10 entry, ladder 2, 3, 5, 8, 12, 15, 18, 25, 40 (ETB 138 of bids, max spend 148)… in santim.
const ladderSantim = [200, 300, 500, 800, 1200, 1500, 1800, 2500, 4000];
const drop = { entryFeeSantim: 1000, ladderSantim };

describe("the bids a balance covers after the entry, on the drop's own ladder (F90 plan D1)", () => {
  it("the board's ETB 85: the entry and 7 bids (2+3+5+8+12+15+18 = 63, the 8th's 25 is past 75)", () => {
    expect(bidsCovered(drop, 8500)).toBe(7);
  });

  it("in order, on this drop's ladder, not a default one", () => {
    expect(bidsCovered({ entryFeeSantim: 500, ladderSantim: [1000, 1000, 1000] }, 2600)).toBe(2);
  });

  it("an exact fit counts the bid it pays for", () => {
    expect(bidsCovered(drop, 1000 + 200 + 300)).toBe(2);
  });

  it("capped at the ladder's bids, however big the balance", () => {
    expect(bidsCovered(drop, 1_000_000)).toBe(ladderSantim.length);
  });

  it("the entry alone: 0 bids", () => {
    expect(bidsCovered(drop, 1000)).toBe(0);
    expect(bidsCovered(drop, 1199)).toBe(0);
  });

  it("under the entry: none (no line)", () => {
    expect(bidsCovered(drop, 999)).toBeNull();
    expect(bidsCovered(drop, 0)).toBeNull();
  });

  it("a free entry: the whole balance pays bids", () => {
    expect(bidsCovered({ entryFeeSantim: 0, ladderSantim }, 500)).toBe(2);
  });
});
