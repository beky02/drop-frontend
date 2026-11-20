import { describe, expect, it } from "vitest";
import { formatEtb, type MoneyLocale } from "./money";

describe("formatEtb", () => {
  it.each(["am", "en"] as const)("formats santim as ETB with grouping in %s", (locale) => {
    expect(formatEtb(125000, locale)).toBe("ETB 1,250");
    expect(formatEtb(16800, locale)).toBe("ETB 168");
    expect(formatEtb(200, locale)).toBe("ETB 2");
    expect(formatEtb(0, locale)).toBe("ETB 0");
    expect(formatEtb(123456789000, locale)).toBe("ETB 1,234,567,890");
  });

  it("shows two decimals only when there are santim", () => {
    expect(formatEtb(125050, "en")).toBe("ETB 1,250.50");
    expect(formatEtb(5, "en")).toBe("ETB 0.05");
    expect(formatEtb(99, "am")).toBe("ETB 0.99");
  });

  it("writes a debit with a minus sign before ETB (F1 ledger rows)", () => {
    expect(formatEtb(-800, "en")).toBe("−ETB 8");
    expect(formatEtb(-125050, "am")).toBe("−ETB 1,250.50");
    expect(formatEtb(-0, "en")).toBe("ETB 0");
  });

  it("names an unknown locale instead of failing obscurely", () => {
    expect(() => formatEtb(125000, "om" as MoneyLocale)).toThrow(/locale "om"/);
    expect(() => formatEtb(125000, "toString" as MoneyLocale)).toThrow(RangeError);
  });

  it("throws on a non-integer or unsafe amount instead of showing a wrong one", () => {
    expect(() => formatEtb(12.5, "en")).toThrow(RangeError);
    expect(() => formatEtb(19.99 * 100, "en")).toThrow(RangeError);
    expect(() => formatEtb(Number.NaN, "am")).toThrow(RangeError);
    expect(() => formatEtb(Number.MAX_SAFE_INTEGER + 1, "am")).toThrow(RangeError);
  });
});
