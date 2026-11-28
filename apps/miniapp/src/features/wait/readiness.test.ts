// AC 1: the readiness card's numbers are core-ts's — `maxSpend − spent` against the balance, the bids it covers in
// order — for the fixture rows as literals and for every ladder length, entry and balance around each running total.
import { cumulativeSpend, maxSpend } from "@drop/core-ts";
import { describe, expect, it } from "vitest";
import { readiness } from "./readiness";

/** The golden default ladder (fee_ladder_cases.csv: ETB 2, 3, 5, 8, 10, 15, 20, 25, 30, 40; entry ETB 10). */
const LADDER = [200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000];
const ENTRY = 1000;
const joined = { ladderSantim: LADDER, entryFeeSantim: ENTRY, spentSantim: ENTRY, bidsUsed: 0 };

describe("readiness (AC 1)", () => {
  it("the fixture rows: ETB 75 covers 7 of 10 bids, ETB 83 more for all of them (ETB 158)", () => {
    expect(readiness({ ...joined, balanceSantim: 7500 })).toEqual({
      total: 10,
      covered: 7,
      remainingSantim: 15800,
      neededSantim: 8300,
      balanceSantim: 7500,
    });
  });

  it("every bid covered, exactly or more; one santim short covers one bid fewer", () => {
    expect(readiness({ ...joined, balanceSantim: 20000 })).toMatchObject({
      covered: 10,
      neededSantim: 0,
    });
    expect(readiness({ ...joined, balanceSantim: 15800 })).toMatchObject({
      covered: 10,
      neededSantim: 0,
    });
    expect(readiness({ ...joined, balanceSantim: 15799 })).toMatchObject({
      covered: 9,
      neededSantim: 1,
    });
  });

  it("no bid covered: ETB 1 against the ETB 2 first bid, ETB 157 more", () => {
    expect(readiness({ ...joined, balanceSantim: 100 })).toMatchObject({
      covered: 0,
      remainingSantim: 15800,
      neededSantim: 15700,
    });
    expect(readiness({ ...joined, balanceSantim: 0 })).toMatchObject({
      covered: 0,
      neededSantim: 15800,
    });
  });

  it("a free entry (design-spec §8.5): the same ladder, nothing paid yet", () => {
    expect(
      readiness({ ...joined, entryFeeSantim: 0, spentSantim: 0, balanceSantim: 7500 }),
    ).toMatchObject({ total: 10, covered: 7, remainingSantim: 15800, neededSantim: 8300 });
  });

  it("matches core-ts for every ladder length, entry, bids used and balance around each running total", () => {
    const ladders = [
      ...LADDER.map((_, i) => LADDER.slice(0, i + 1)),
      [100, 100, 170, 280, 470],
      [5000],
    ];
    let cases = 0;
    for (const ladderSantim of ladders) {
      for (const entryFeeSantim of [0, ENTRY]) {
        for (let bidsUsed = 0; bidsUsed <= ladderSantim.length; bidsUsed++) {
          const spentSantim = cumulativeSpend({ bidsUsed, entryFeeSantim, ladderSantim });
          const remainingSantim = maxSpend(entryFeeSantim, ladderSantim) - spentSantim;
          // The cost of the next k bids, k = 0 … all of them: core-ts's running totals from here.
          const costs = Array.from(
            { length: ladderSantim.length - bidsUsed + 1 },
            (_, k) =>
              cumulativeSpend({ bidsUsed: bidsUsed + k, entryFeeSantim, ladderSantim }) -
              spentSantim,
          );
          const balances = costs
            .flatMap((cost) => [cost - 1, cost, cost + 1])
            .filter((b) => b >= 0);
          for (const balanceSantim of balances) {
            const got = readiness({
              ladderSantim,
              entryFeeSantim,
              spentSantim,
              bidsUsed,
              balanceSantim,
            });
            expect(got).toEqual({
              total: ladderSantim.length - bidsUsed,
              covered: costs.filter((cost, k) => k > 0 && cost <= balanceSantim).length,
              remainingSantim,
              neededSantim: Math.max(0, remainingSantim - balanceSantim),
              balanceSantim,
            });
            cases++;
          }
        }
      }
    }
    expect(cases).toBeGreaterThan(1000);
  });

  it("a spend that isn't the ladder's (above the maximum, or not the entry before any bid) is no card", () => {
    expect(readiness({ ...joined, spentSantim: 16801, balanceSantim: 7500 })).toBeNull();
    // A pre-join answer (nothing spent) against a paid entry: "All 10 bids" would read ETB 168 (money M2).
    expect(readiness({ ...joined, spentSantim: 0, balanceSantim: 7500 })).toBeNull();
    expect(
      readiness({ ...joined, bidsUsed: 2, spentSantim: 1000, balanceSantim: 7500 }),
    ).toBeNull();
  });

  it("input the contract doesn't allow throws, as core-ts does", () => {
    expect(() => readiness({ ...joined, balanceSantim: 75.5 })).toThrow(RangeError);
    expect(() => readiness({ ...joined, balanceSantim: -1 })).toThrow(RangeError);
    expect(() => readiness({ ...joined, bidsUsed: 11, balanceSantim: 7500 })).toThrow(RangeError);
  });
});

// F29b AC5: Get ready's "covers N of M" — N from a non-default ladder and balance, M from `maxBids` (0.13.14), else the
// ladder's length.
describe("readiness: N of M (F29b AC5)", () => {
  /** A drop's own ladder (not the default): ETB 1, 2.50, 4, 7, 12 after an ETB 5 entry. */
  const OWN = [100, 250, 400, 700, 1200];
  const own = { ladderSantim: OWN, entryFeeSantim: 500, spentSantim: 500, bidsUsed: 0 };

  it("ETB 8 covers 3 of the 5 bids (1 + 2.50 + 4 = 7.50; the fourth would be 14.50); M is the ladder's length", () => {
    expect(readiness({ ...own, balanceSantim: 800 })).toMatchObject({ total: 5, covered: 3 });
  });

  it("M from maxBids when the drop sets fewer bids than its ladder has", () => {
    expect(readiness({ ...own, balanceSantim: 800, maxBids: 4 })).toMatchObject({
      total: 4,
      covered: 3,
      remainingSantim: 1450, // the four fees: what the rest can cost
    });
    expect(readiness({ ...own, balanceSantim: 100_000, maxBids: 4 })).toMatchObject({
      total: 4,
      covered: 4,
      neededSantim: 0,
    });
  });

  it("maxBids the server's own count: more than the ladder or fewer than the bids used is no card, not a made-up line", () => {
    expect(readiness({ ...own, balanceSantim: 800, maxBids: 6 })).toBeNull();
    expect(
      readiness({ ...own, spentSantim: 850, bidsUsed: 2, balanceSantim: 800, maxBids: 1 }),
    ).toBeNull();
  });
});
