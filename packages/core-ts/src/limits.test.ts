import { describe, expect, it } from "vitest";
import { eachGoldenRow, int, readGolden } from "../test/golden";
import { limitCheck, type LimitCheck } from "./limits";

const cases = readGolden("limits_cases.csv", [
  "case",
  "daily_limit_santim",
  "today_spent_santim",
  "monthly_limit_santim",
  "month_spent_santim",
  "charge_santim",
  "expected",
]);

describe("limits_cases.csv", () => {
  it("still says daily is checked before monthly and entry fees count", () => {
    expect(cases.comment).toBe("# daily checked before monthly; entry fees count");
  });

  eachGoldenRow(cases, { labels: ["case"], title: (row) => row.case! }, (row) => {
    expect(
      limitCheck({
        dailyLimitSantim: int(row.daily_limit_santim),
        todaySpentSantim: int(row.today_spent_santim),
        monthlyLimitSantim: int(row.monthly_limit_santim),
        monthSpentSantim: int(row.month_spent_santim),
        chargeSantim: int(row.charge_santim),
      }),
    ).toBe(row.expected as LimitCheck);
  });
});

describe("limitCheck", () => {
  const base = {
    dailyLimitSantim: 30000,
    todaySpentSantim: 0,
    monthlyLimitSantim: 200000,
    monthSpentSantim: 0,
    chargeSantim: 1000,
  };

  it("checks the daily limit before the monthly one", () => {
    expect(limitCheck({ ...base, todaySpentSantim: 29500, monthSpentSantim: 199500 })).toBe(
      "LIMIT_REACHED_DAILY",
    );
  });

  it("allows a charge that lands exactly on the monthly limit", () => {
    expect(limitCheck({ ...base, monthSpentSantim: 199000 })).toBe("OK");
  });

  it("takes the API's limits object as it comes, pending fields included", () => {
    const limits = {
      dailyLimitSantim: 30000,
      monthlyLimitSantim: 200000,
      todaySpentSantim: 29500,
      monthSpentSantim: 50000,
      pendingDailyLimitSantim: null,
      pendingMonthlyLimitSantim: null,
      pendingEffectiveAt: "2026-11-21T09:00:00.000Z",
    };
    expect(limitCheck({ ...limits, chargeSantim: 1000 })).toBe("LIMIT_REACHED_DAILY");
  });

  it("rejects non-integer or negative santim", () => {
    expect(() => limitCheck({ ...base, chargeSantim: 10.5 })).toThrow(RangeError);
    expect(() => limitCheck({ ...base, todaySpentSantim: -1 })).toThrow(RangeError);
  });
});
