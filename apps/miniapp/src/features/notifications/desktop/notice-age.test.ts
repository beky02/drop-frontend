// F108 plan D2: the panel's short age, by the board's steps, in Addis Ababa days (UTC+3, no daylight saving).
import { describe, expect, it } from "vitest";
import { noticeAge } from "./notice-age";

const MIN = 60_000;
const HOUR = 60 * MIN;
// Wednesday 10 Dec 2026, 20:30 in Addis (17:30 UTC).
const NOW = Date.parse("2026-12-10T17:30:00Z");

describe("noticeAge (F108 plan D2)", () => {
  it("under an hour: its minutes, at least 1", () => {
    expect(noticeAge(NOW - 30_000, NOW)).toEqual({ kind: "min", n: 1 });
    expect(noticeAge(NOW + 5_000, NOW)).toEqual({ kind: "min", n: 1 });
    expect(noticeAge(NOW - 59 * MIN, NOW)).toEqual({ kind: "min", n: 59 });
  });

  it("the same Addis day: its hours", () => {
    expect(noticeAge(NOW - HOUR, NOW)).toEqual({ kind: "hour", n: 1 });
    // 00:10 in Addis the same day (21:10 UTC the day before).
    expect(noticeAge(Date.parse("2026-12-09T21:10:00Z"), NOW)).toEqual({ kind: "hour", n: 20 });
  });

  it("the Addis day before: yesterday, even under 24 hours ago", () => {
    // 23:50 in Addis on the 9th (20:50 UTC): 21 h 40 min ago, but yesterday there.
    expect(noticeAge(Date.parse("2026-12-09T20:50:00Z"), NOW)).toEqual({ kind: "yesterday" });
    // 00:00 in Addis on the 9th.
    expect(noticeAge(Date.parse("2026-12-08T21:00:00Z"), NOW)).toEqual({ kind: "yesterday" });
  });

  it("within the week: its weekday; older: its date", () => {
    expect(noticeAge(Date.parse("2026-12-08T20:59:00Z"), NOW)).toEqual({ kind: "weekday" });
    expect(noticeAge(Date.parse("2026-12-04T10:00:00Z"), NOW)).toEqual({ kind: "weekday" });
    expect(noticeAge(Date.parse("2026-12-03T10:00:00Z"), NOW)).toEqual({ kind: "date" });
  });
});
