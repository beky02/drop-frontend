import { describe, expect, it } from "vitest";
import { toEthiopian } from "./ethiopian-date";

describe("toEthiopian (F24a: the Ethiopian date in dateLine, 05-design-system §7.8)", () => {
  it("F24's anchors: today, New Year 2019 and the leap year's Pagume 6", () => {
    expect(toEthiopian({ year: 2026, month: 11, day: 26 })).toEqual({
      year: 2019,
      month: 3,
      day: 17,
    }); // Hidar 17
    expect(toEthiopian({ year: 2026, month: 9, day: 11 })).toEqual({
      year: 2019,
      month: 1,
      day: 1,
    }); // Meskerem 1
    expect(toEthiopian({ year: 2027, month: 9, day: 11 })).toEqual({
      year: 2019,
      month: 13,
      day: 6,
    }); // Pagume 6
  });

  it("the day after a leap Pagume 6 is the next New Year, a day later than usual", () => {
    expect(toEthiopian({ year: 2027, month: 9, day: 12 })).toEqual({
      year: 2020,
      month: 1,
      day: 1,
    });
    expect(toEthiopian({ year: 2023, month: 9, day: 12 })).toEqual({
      year: 2016,
      month: 1,
      day: 1,
    });
    expect(toEthiopian({ year: 2024, month: 9, day: 11 })).toEqual({
      year: 2017,
      month: 1,
      day: 1,
    });
  });

  it("a common year's Pagume has 5 days", () => {
    expect(toEthiopian({ year: 2026, month: 9, day: 10 })).toEqual({
      year: 2018,
      month: 13,
      day: 5,
    });
  });

  it("months are 30 days: the last day of Hidar, then Tahsas 1", () => {
    expect(toEthiopian({ year: 2026, month: 12, day: 9 })).toEqual({
      year: 2019,
      month: 3,
      day: 30,
    });
    expect(toEthiopian({ year: 2026, month: 12, day: 10 })).toEqual({
      year: 2019,
      month: 4,
      day: 1,
    });
  });

  it("Gregorian leap days and year ends convert", () => {
    expect(toEthiopian({ year: 2028, month: 2, day: 29 })).toEqual({
      year: 2020,
      month: 6,
      day: 21,
    });
    expect(toEthiopian({ year: 2026, month: 1, day: 1 })).toEqual({
      year: 2018,
      month: 4,
      day: 23,
    });
  });

  it("refuses a date that doesn't exist", () => {
    expect(() => toEthiopian({ year: 2026, month: 2, day: 30 })).toThrow();
    expect(() => toEthiopian({ year: 2026, month: 13, day: 1 })).toThrow();
    expect(() => toEthiopian({ year: 2026.5, month: 1, day: 1 })).toThrow();
  });
});
