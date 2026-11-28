import { describe, expect, it } from "vitest";
import {
  checkRow,
  countDataLines,
  etbToSantim,
  int,
  parseGolden,
  readGoldenText,
  splitCsvLine,
} from "./golden";

const GOLDEN_FILES = {
  "clock_cases.csv": 15,
  "phase_cases.csv": 11,
  "fee_ladder_cases.csv": 10,
  "ladder_validation_cases.csv": 13,
  "limits_cases.csv": 6,
} as const;

describe("golden CSV reader", () => {
  it("splits quoted fields with commas and escaped quotes", () => {
    expect(splitCsvLine('a,"b, c","say ""hi""",')).toEqual(["a", "b, c", 'say "hi"', ""]);
  });

  it("throws on an unclosed quote", () => {
    expect(() => splitCsvLine('a,"b')).toThrow(/Unclosed quote/);
  });

  it("returns the # line as the comment, never as a row", () => {
    const golden = parseGolden("# params x=1\na,b\n1,2\n\n3,4\n", ["a", "b"]);
    expect(golden.comment).toBe("# params x=1");
    expect(golden.rows).toEqual([
      { a: "1", b: "2" },
      { a: "3", b: "4" },
    ]);
  });

  it("rejects a header that differs from the checked columns", () => {
    expect(() => parseGolden("a,b,c\n1,2,3\n", ["a", "b"])).toThrow(/Golden header changed/);
    expect(() => parseGolden("a,x\n1,2\n", ["a", "b"])).toThrow(/Golden header changed/);
  });

  it("rejects a row with the wrong number of fields", () => {
    expect(() => parseGolden("a,b\n1,2,3\n", ["a", "b"])).toThrow(/has 3 fields/);
  });

  it("fails a row whose checked column the test never read", () => {
    const row = { case: "x", input: "1", expected: "2" };
    expect(() =>
      checkRow(row, ["input", "expected"], (r) => {
        void r.input;
      }),
    ).toThrow(/Golden columns not checked: expected/);
    expect(() =>
      checkRow(row, ["input", "expected"], (r) => {
        void [r.input, r.expected];
      }),
    ).not.toThrow();
  });

  it("reads integers strictly", () => {
    expect(int("-12")).toBe(-12);
    expect(() => int("12.5")).toThrow();
    expect(() => int("1e3")).toThrow();
    expect(() => int("")).toThrow();
    expect(etbToSantim("40")).toBe(4000);
  });

  // Counted without the parser: a parser bug that drops rows can't hide here.
  it.each(Object.entries(GOLDEN_FILES))("%s has %i data rows", (name, rows) => {
    expect(countDataLines(readGoldenText(name))).toBe(rows);
  });
});
