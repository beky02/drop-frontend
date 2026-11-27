// F26b AC8: the Drops tab's chips — counts over the loaded lists, the one order (running first, then the soonest
// start), "Today" on Addis Ababa's calendar day by the server-offset clock, no Joined chip signed out.
import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { filterOptions, isTodayInAddis, matches, ordered } from "./drops-filter";

type Drop = Schemas["DropSummary"];
let n = 0;
const drop = (over: Partial<Drop> & { category?: Schemas["ProductCategory"] } = {}): Drop => {
  const { category = "PHONE", ...rest } = over;
  n += 1;
  return {
    id: `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    status: "SCHEDULED",
    startAt: "2026-11-27T17:00:00.000Z",
    registrationOpensAt: "2026-11-26T00:00:00.000Z",
    product: { name: `Drop ${n}`, image: "https://cdn.drop.test/x.svg", category },
    entryFeeSantim: 1000,
    registeredCount: 1,
    ...rest,
  } as Drop;
};

// 27 Nov 2026, 12:00 in Addis Ababa (UTC+3) = 09:00 UTC.
const NOW = Date.UTC(2026, 10, 27, 9, 0);

describe("isTodayInAddis (AC8): Addis Ababa's calendar day, by the server's clock", () => {
  it("23:59 Addis is today, 00:01 Addis the next day is not", () => {
    expect(isTodayInAddis("2026-11-27T20:59:00.000Z", NOW)).toBe(true); // 23:59 Addis
    expect(isTodayInAddis("2026-11-27T21:01:00.000Z", NOW)).toBe(false); // 00:01 Addis on the 28th
    expect(isTodayInAddis("2026-11-26T21:01:00.000Z", NOW)).toBe(true); // 00:01 Addis on the 27th
  });

  it("a phone clock 5 hours off doesn't move the day: the caller passes the server's now", () => {
    const skewedPhone = NOW + 5 * 3_600_000;
    const offset = -5 * 3_600_000; // the pong's offset corrects it
    expect(isTodayInAddis("2026-11-27T20:59:00.000Z", skewedPhone + offset)).toBe(true);
    // A phone 13 h fast, uncorrected, is already on the 28th in Addis: the 23:59 drop would read as yesterday's.
    expect(isTodayInAddis("2026-11-27T20:59:00.000Z", NOW + 13 * 3_600_000)).toBe(false);
  });
});

describe("filterOptions (AC8)", () => {
  const live = [drop({ status: "LIVE", startAt: "2026-11-27T07:00:00.000Z", isRegistered: true })];
  const upcoming = [
    drop({ startAt: "2026-11-27T17:00:00.000Z", category: "TV", isRegistered: true }), // today
    drop({ startAt: "2026-11-28T16:30:00.000Z", category: "APPLIANCE" }),
    drop({ startAt: "2026-11-29T17:00:00.000Z", isRegistered: true }),
    drop({ startAt: "2026-11-30T16:00:00.000Z", category: "APPLIANCE" }),
  ];

  it("counts over every loaded drop: All, Live now, Joined, Today, then a chip per labelled category present", () => {
    expect(filterOptions(live, upcoming, { signedIn: true, serverNowMs: NOW })).toEqual([
      { value: "all", count: 5 },
      { value: "live", count: 1 },
      { value: "joined", count: 3 },
      { value: "today", count: 2 },
      { value: "category:PHONE", count: 2 },
      { value: "category:TV", count: 1 },
    ]);
  });

  it("signed out: no Joined chip", () => {
    const values = filterOptions(live, upcoming, { signedIn: false, serverNowMs: NOW }).map(
      (o) => o.value,
    );
    expect(values).not.toContain("joined");
    expect(values[0]).toBe("all");
  });

  it("a category without copy gets no chip (its drops stay under All, Today…)", () => {
    const values = filterOptions(live, upcoming, { signedIn: true, serverNowMs: NOW }).map(
      (o) => o.value,
    );
    expect(values).not.toContain("category:APPLIANCE");
  });

  it("the order: running first, then the soonest start", () => {
    const later = drop({ startAt: "2026-12-01T17:00:00.000Z" });
    const sooner = drop({ startAt: "2026-11-28T08:00:00.000Z" });
    // Late to start (still SCHEDULED past its start time): the running drop comes first all the same.
    const late = drop({ startAt: "2026-11-27T05:00:00.000Z" });
    const paused = drop({ status: "PAUSED", startAt: "2026-11-27T06:00:00.000Z" });
    expect(ordered([paused], [later, sooner, late]).map((d) => d.id)).toEqual([
      paused.id,
      late.id,
      sooner.id,
      later.id,
    ]);
  });

  it("matches: each filter keeps its own drops", () => {
    const [joinedLive] = live;
    const [tvToday, appliance] = upcoming;
    expect(matches(joinedLive!, "live", NOW)).toBe(true);
    expect(matches(tvToday!, "today", NOW)).toBe(true);
    expect(matches(appliance!, "today", NOW)).toBe(false);
    expect(matches(tvToday!, "category:TV", NOW)).toBe(true);
    expect(matches(appliance!, "joined", NOW)).toBe(false);
    expect(matches(appliance!, "all", NOW)).toBe(true);
  });

  it("no time yet (before the first tick): nothing is today", () => {
    const [tvToday] = upcoming;
    expect(matches(tvToday!, "today", null)).toBe(false);
    const today = filterOptions(live, upcoming, { signedIn: true, serverNowMs: null }).find(
      (o) => o.value === "today",
    );
    expect(today).toEqual({ value: "today", count: 0 });
  });

  it("a drop in both lists (it started; the upcoming list is older) counts once, as running (review Q8)", () => {
    const started = drop({ startAt: "2026-11-27T08:00:00.000Z" });
    const nowLive = { ...started, status: "LIVE" as const };
    const options = filterOptions([nowLive], [started, ...upcoming], {
      signedIn: true,
      serverNowMs: NOW,
    });
    expect(options.find((o) => o.value === "all")).toEqual({ value: "all", count: 5 });
    expect(options.find((o) => o.value === "live")).toEqual({ value: "live", count: 1 });
    const list = ordered([nowLive], [started, ...upcoming]);
    expect(list.filter((d) => d.id === started.id)).toEqual([nowLive]);
  });
});
