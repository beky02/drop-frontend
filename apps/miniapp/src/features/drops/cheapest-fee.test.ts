// The cheapest open fee (the owner, 27 Nov 2026): WalletChip's `low` and F26b's `drops.sub` both read it.
import { describe, expect, it } from "vitest";
import { cheapestOpenFeeSantim, isBalanceLow } from "./cheapest-fee";

const drop = (over: Partial<Parameters<typeof cheapestOpenFeeSantim>[0][number]> = {}) => ({
  status: "SCHEDULED" as const,
  joinOpen: true,
  isRegistered: false,
  entryFeeSantim: 1000,
  ...over,
});

describe("cheapestOpenFeeSantim", () => {
  it("no drops loaded: none", () => {
    expect(cheapestOpenFeeSantim([])).toBeNull();
  });

  it("one open drop: its fee", () => {
    expect(cheapestOpenFeeSantim([drop({ entryFeeSantim: 2000 })])).toBe(2000);
  });

  it("mixed fees: the lowest, live or upcoming", () => {
    expect(
      cheapestOpenFeeSantim([
        drop({ entryFeeSantim: 2000 }),
        drop({ status: "LIVE", entryFeeSantim: 500 }),
        drop({ entryFeeSantim: 1000 }),
      ]),
    ).toBe(500);
  });

  it("a closed drop doesn't count: joining closed, paused, ended, or already joined", () => {
    expect(
      cheapestOpenFeeSantim([
        drop({ status: "LIVE", joinOpen: false, entryFeeSantim: 100 }),
        drop({ status: "PAUSED", entryFeeSantim: 200 }),
        drop({ status: "AWARDED", entryFeeSantim: 300 }),
        drop({ isRegistered: true, entryFeeSantim: 400 }),
        drop({ entryFeeSantim: 1000 }),
      ]),
    ).toBe(1000);
    expect(cheapestOpenFeeSantim([drop({ joinOpen: false })])).toBeNull();
  });

  it("no joinOpen from the API (before B20): an upcoming drop counts, a live one doesn't (review C5)", () => {
    expect(
      cheapestOpenFeeSantim([drop({ status: "LIVE", joinOpen: undefined, entryFeeSantim: 700 })]),
    ).toBeNull();
    expect(cheapestOpenFeeSantim([drop({ joinOpen: undefined, entryFeeSantim: 700 })])).toBe(700);
  });
});

describe("isBalanceLow", () => {
  it("under the cheapest fee: low; exactly the fee: not low (it covers it)", () => {
    expect(isBalanceLow(999, 1000)).toBe(true);
    expect(isBalanceLow(1000, 1000)).toBe(false);
    expect(isBalanceLow(8500, 1000)).toBe(false);
  });

  it("no open drop loaded, or no balance yet: never low", () => {
    expect(isBalanceLow(0, null)).toBe(false);
    expect(isBalanceLow(undefined, 1000)).toBe(false);
    expect(isBalanceLow(null, 1000)).toBe(false);
  });
});
