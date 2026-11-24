// @vitest-environment node
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { LIMIT_MAX_SANTIM, limitChange, wholeEtbToSantim } from "./limit-input";

describe("wholeEtbToSantim — what the user typed, in whole birr, as santim (no floats)", () => {
  it.each([
    ["0", 0],
    ["5", 500],
    ["250", 25000],
    [" 300 ", 30000],
    ["2000", 200000],
    ["007", 700],
  ])("%j → %i", (typed, santim) => {
    expect(wholeEtbToSantim(typed)).toBe(santim);
  });

  it.each(["", " ", "2.5", "1,000", "-5", "1e3", "٣٠٠", "abc", "12 3", "9".repeat(20)])(
    "%j is not a whole amount",
    (typed) => {
      expect(wholeEtbToSantim(typed)).toBeNull();
    },
  );
});

describe("LIMIT_MAX_SANTIM", () => {
  it("is the contract's maximum for each limit (PUT /me/limits)", () => {
    const yaml = readFileSync(
      fileURLToPath(new URL("../../../../../contracts/openapi.yaml", import.meta.url)),
      "utf8",
    );
    const operation = yaml.slice(yaml.indexOf("  /me/limits:"), yaml.indexOf("  /me/break:"));
    const maximum = (field: string) =>
      Number(
        new RegExp(`${field}: \\{ type: integer, minimum: 0, maximum: (\\d+) \\}`).exec(
          operation,
        )?.[1],
      );
    expect(LIMIT_MAX_SANTIM).toEqual({
      daily: maximum("dailyLimitSantim"),
      monthly: maximum("monthlyLimitSantim"),
    });
  });
});

describe("limitChange — what a value would do, by the contract's rules (display only)", () => {
  const limits = {
    dailyLimitSantim: 20000,
    monthlyLimitSantim: 150000,
    pendingDailyLimitSantim: null,
    pendingMonthlyLimitSantim: null,
  };
  it("below the limit lowers it now, the limit itself keeps it, above raises it", () => {
    expect(limitChange(limits, "daily", 10000)).toEqual({ kind: "lower", cancelsPending: null });
    expect(limitChange(limits, "daily", 20000)).toEqual({ kind: "none" });
    expect(limitChange(limits, "daily", 25000)).toEqual({
      kind: "raise",
      keepsTime: false,
      restartsOther: false,
    });
  });

  it("with a pending raise: at or below the limit cancels it; at most the pending one keeps its time", () => {
    const pending = { ...limits, pendingDailyLimitSantim: 30000 };
    expect(limitChange(pending, "daily", 15000)).toEqual({ kind: "lower", cancelsPending: 30000 });
    expect(limitChange(pending, "daily", 20000)).toEqual({ kind: "keep", cancelsPending: 30000 });
    expect(limitChange(pending, "daily", 25000)).toEqual({
      kind: "raise",
      keepsTime: true,
      restartsOther: false,
    });
    expect(limitChange(pending, "daily", 30000)).toMatchObject({ keepsTime: true });
  });

  it("a new raise of one limit restarts the other's pending wait", () => {
    const pendingMonth = { ...limits, pendingMonthlyLimitSantim: 200000 };
    expect(limitChange(pendingMonth, "daily", 25000)).toEqual({
      kind: "raise",
      keepsTime: false,
      restartsOther: true,
    });
    // A raise that keeps its own time is no new raise: the other's wait stays.
    const both = { ...pendingMonth, pendingDailyLimitSantim: 30000 };
    expect(limitChange(both, "daily", 25000)).toEqual({
      kind: "raise",
      keepsTime: true,
      restartsOther: false,
    });
    expect(limitChange(both, "monthly", 160000)).toEqual({
      kind: "raise",
      keepsTime: true,
      restartsOther: false,
    });
  });
});
