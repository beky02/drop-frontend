import { describe, expect, it } from "vitest";
import { etbToSantim, int, readGolden } from "../test/golden";
import { PROPERTY_RUNS, seededRandom } from "../test/random";
import {
  LADDER_RULES,
  cumulativeSpend,
  feeFor,
  maxSpend,
  nextFee,
  validateLadder,
  type LadderCheck,
} from "./fees";

// `# default ladder ETB 2,3,5,8,10,15,20,25,30,40; entry ETB 10`, parsed strictly.
function parseLadderParams(comment: string | null): {
  ladderSantim: number[];
  entryFeeSantim: number;
} {
  const match = comment?.match(/ladder ETB ((?:\d+,)*\d+); entry ETB (\d+)/);
  if (!match?.[1] || !match[2])
    throw new Error(`fee_ladder_cases.csv parameters changed: ${comment}`);
  return {
    ladderSantim: match[1].split(",").map(etbToSantim),
    entryFeeSantim: etbToSantim(match[2]),
  };
}

const ladderCases = readGolden("fee_ladder_cases.csv", [
  "bid_number",
  "fee_santim",
  "next_fee_santim",
  "cumulative_with_entry_santim",
]);
const { ladderSantim: LADDER, entryFeeSantim: ENTRY } = parseLadderParams(ladderCases.comment);

const validationCases = readGolden("ladder_validation_cases.csv", [
  "case",
  "ladder_etb",
  "entry_etb",
  "expected",
]);

describe("golden parameters", () => {
  it("reads the default ladder and entry fee from fee_ladder_cases.csv", () => {
    expect(LADDER).toEqual([200, 300, 500, 800, 1000, 1500, 2000, 2500, 3000, 4000]);
    expect(ENTRY).toBe(1000);
  });
});

describe("fee_ladder_cases.csv", () => {
  it.each(ladderCases.rows.map((row) => [row.bid_number!, row] as const))("bid %s", (_, row) => {
    const bidNumber = int(row.bid_number);
    expect(feeFor(bidNumber, LADDER)).toBe(int(row.fee_santim));
    expect(nextFee(bidNumber, LADDER)).toBe(
      row.next_fee_santim === "" ? null : int(row.next_fee_santim),
    );
    expect(
      cumulativeSpend({ bidsUsed: bidNumber, entryFeeSantim: ENTRY, ladderSantim: LADDER }),
    ).toBe(int(row.cumulative_with_entry_santim));
  });

  it("the last row's total is the max spend (ETB 168)", () => {
    const last = ladderCases.rows.at(-1)!;
    expect(int(last.bid_number)).toBe(LADDER.length);
    expect(maxSpend(ENTRY, LADDER)).toBe(int(last.cumulative_with_entry_santim));
  });
});

describe("ladder_validation_cases.csv", () => {
  it.each(validationCases.rows.map((row) => [row.case!, row] as const))("%s", (_, row) => {
    const ladderSantim = row.ladder_etb!.split(" ").map(etbToSantim);
    expect(validateLadder(ladderSantim, etbToSantim(row.entry_etb!))).toBe(
      row.expected as LadderCheck,
    );
  });
});

describe("feeFor and nextFee", () => {
  it("there is no fee past the last bid", () => {
    expect(feeFor(LADDER.length + 1, LADDER)).toBeNull();
    expect(nextFee(LADDER.length, LADDER)).toBeNull();
  });

  it("the next fee before any bid is the first bid's", () => {
    expect(nextFee(0, LADDER)).toBe(200);
  });

  it("rejects a bid number below 1, a non-integer, or a bad ladder", () => {
    expect(() => feeFor(0, LADDER)).toThrow(RangeError);
    expect(() => feeFor(1.5, LADDER)).toThrow(RangeError);
    expect(() => nextFee(-1, LADDER)).toThrow(RangeError);
    expect(() => feeFor(1, [])).toThrow(RangeError);
    expect(() => feeFor(1, [200.5])).toThrow(RangeError);
  });
});

describe("cumulativeSpend and maxSpend", () => {
  it("is the entry fee alone before any bid", () => {
    expect(cumulativeSpend({ bidsUsed: 0, entryFeeSantim: ENTRY, ladderSantim: LADDER })).toBe(
      1000,
    );
  });

  it("works with a free entry (design-spec §8.5)", () => {
    expect(maxSpend(0, LADDER)).toBe(15800);
  });

  it("rejects more bids than the ladder has", () => {
    expect(() =>
      cumulativeSpend({ bidsUsed: LADDER.length + 1, entryFeeSantim: ENTRY, ladderSantim: LADDER }),
    ).toThrow(RangeError);
  });

  it("rejects a negative or non-integer entry fee", () => {
    expect(() => maxSpend(-100, LADDER)).toThrow(RangeError);
    expect(() => maxSpend(10.5, LADDER)).toThrow(RangeError);
  });
});

describe("validateLadder", () => {
  it("allows exactly a 1.7× step and the guardrail edges", () => {
    expect(validateLadder([1000, 1700], 0)).toBe("OK");
    expect(validateLadder([1000, 1701], 0)).toBe("STEP_ABOVE_1_7X");
    expect(validateLadder([5000], 0)).toBe("OK");
    expect(validateLadder([5001], 0)).toBe("FEE_ABOVE_50");
    expect(validateLadder([200], 5000)).toBe("OK");
    expect(validateLadder([200], 5001)).toBe("ENTRY_OUT_OF_RANGE");
    expect(validateLadder([200], -1)).toBe("ENTRY_OUT_OF_RANGE");
  });

  it("an empty ladder is LADDER_LENGTH", () => {
    expect(validateLadder([], 0)).toBe("LADDER_LENGTH");
  });

  it("a fee below ETB 1 is FEE_NOT_POSITIVE (plan decision 3)", () => {
    expect(validateLadder([99, 100], 0)).toBe("FEE_NOT_POSITIVE");
    expect(validateLadder([100, 150], 0)).toBe("OK");
  });

  it("mirrors the golden comment's guardrails", () => {
    expect(LADDER_RULES).toEqual({
      maxBids: 10,
      minFeeSantim: 100,
      maxFeeSantim: 5000,
      maxStepTenths: 17,
      maxEntryFeeSantim: 5000,
      maxTotalSantim: 20000,
    });
  });

  it("rejects non-integer santim instead of judging it", () => {
    expect(() => validateLadder([200.5], 0)).toThrow(RangeError);
    expect(() => validateLadder([200], 0.5)).toThrow(RangeError);
  });
});

describe("properties", () => {
  const random = seededRandom(168);

  it("cumulative spend never decreases and never exceeds maxSpend", () => {
    for (let run = 0; run < PROPERTY_RUNS; run++) {
      const ladderSantim = Array.from({ length: random.int(1, 10) }, () => random.int(1, 5000));
      const entryFeeSantim = random.int(0, 5000);
      const max = maxSpend(entryFeeSantim, ladderSantim);
      let previous = -1;
      for (let bidsUsed = 0; bidsUsed <= ladderSantim.length; bidsUsed++) {
        const spent = cumulativeSpend({ bidsUsed, entryFeeSantim, ladderSantim });
        expect(spent).toBeGreaterThanOrEqual(previous);
        expect(spent).toBeLessThanOrEqual(max);
        previous = spent;
      }
      expect(previous).toBe(max);
    }
  });
});
