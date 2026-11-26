// Gregorian → Ethiopian calendar (F24a), for the date line's "Hidar 17, 2019 E.C." (05-design-system §7.8). Pure: a
// calendar date in, a calendar date out — no clock and no time zone (the caller takes the date in Addis time).
// Through the Julian day number: the Ethiopian year has 12 months of 30 days and Pagume of 5 (6 in the year before
// a Gregorian leap year, i.e. when the Ethiopian year mod 4 is 3), in 4-year cycles of 1,461 days.

export type CalendarDate = {
  year: number;
  /** 1–12 Gregorian; 1–13 Ethiopian (13 = Pagume). */
  month: number;
  day: number;
};

/**
 * The Julian day number of Meskerem 1 of year 0 (Amete Mihret; year 1 begins 365 days later, JDN 1,724,221). Counting
 * from year 0 puts each 4-year cycle's leap year (year mod 4 = 3) last.
 */
const ETHIOPIAN_YEAR_0 = 1_723_856;

function gregorianToJdn({ year, month, day }: CalendarDate): number {
  const a = Math.floor((14 - month) / 12);
  const y = year + 4800 - a;
  const m = month + 12 * a - 3;
  return (
    day +
    Math.floor((153 * m + 2) / 5) +
    365 * y +
    Math.floor(y / 4) -
    Math.floor(y / 100) +
    Math.floor(y / 400) -
    32_045
  );
}

function isRealGregorian({ year, month, day }: CalendarDate): boolean {
  if (![year, month, day].every(Number.isSafeInteger) || month < 1 || month > 12 || day < 1)
    return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]!;
  return day <= days;
}

/** A Gregorian calendar date as an Ethiopian one: 2026-11-26 → `{ year: 2019, month: 3, day: 17 }` (Hidar 17). */
export function toEthiopian(date: CalendarDate): CalendarDate {
  if (!isRealGregorian(date)) {
    throw new RangeError(`Not a Gregorian date: ${date.year}-${date.month}-${date.day}`);
  }
  const days = gregorianToJdn(date) - ETHIOPIAN_YEAR_0;
  const cycle = Math.floor(days / 1461);
  const inCycle = days - cycle * 1461;
  // The cycle's last year has 366 days: its day 1,460 (0-based) is Pagume 6, not the next New Year.
  const yearInCycle = Math.min(Math.floor(inCycle / 365), 3);
  const dayOfYear = inCycle - yearInCycle * 365;
  return {
    year: 4 * cycle + yearInCycle,
    month: Math.floor(dayOfYear / 30) + 1,
    day: (dayOfYear % 30) + 1,
  };
}
