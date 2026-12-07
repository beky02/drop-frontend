import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import {
  ENDED,
  addisDayIndex,
  chipsOf,
  filterWeek,
  inView,
  laterDays,
  movesOn,
  tonight,
  trustShown,
  typeFrom,
  typeParam,
  weekOf,
  type HeardWord,
} from "./week";

type Drop = Schemas["DropSummary"];

// Server time injected: Wed 9 Dec 2026, 14:45:30 in Addis Ababa (UTC+3).
const NOW = Date.parse("2026-12-09T11:45:30Z");
/** An instant `day` Addis days from NOW's date at `hh:mm` Addis. */
const at = (day: number, hh: number, mm = 0) =>
  new Date(Date.UTC(2026, 11, 9 + day, hh - 3, mm)).toISOString();

let seq = 0;
function drop(
  overrides: Partial<Drop> & { kind?: "KIT" | "PRODUCT"; category?: string } = {},
): Drop {
  seq += 1;
  const { kind = "PRODUCT", category = "PHONE", ...rest } = overrides;
  return {
    id: `id-${seq}`,
    code: `DR-${String(seq).padStart(5, "0")}`,
    status: "SCHEDULED",
    startAt: at(0, 20),
    postponedFromStartAt: null,
    registrationOpensAt: at(-2, 20),
    joinOpen: true,
    product: {
      name: `Drop ${seq}`,
      image: "https://cdn.drop.test/p.svg",
      category: category as Drop["product"]["category"],
      kind,
      items: [],
      referencePriceSantim: 1_000_000,
    },
    entryFeeSantim: 1000,
    registeredCount: 100,
    maxSpendSantim: 16_800,
    ...rest,
  };
}

const none = new Map<string, Schemas["DropStatus"]>();

describe("addisDayIndex", () => {
  it("counts Addis calendar days from the server's now", () => {
    expect(addisDayIndex(at(0, 23, 59), NOW)).toBe(0);
    expect(addisDayIndex(at(1, 0, 0), NOW)).toBe(1);
    expect(addisDayIndex(at(-1, 23, 0), NOW)).toBe(-1);
    // 21:30 UTC on the 9th is 00:30 Addis on the 10th: tomorrow, whatever the phone's zone says.
    expect(addisDayIndex("2026-12-09T21:30:00Z", NOW)).toBe(1);
  });
});

describe("weekOf: the sections (AC3)", () => {
  it("puts live drops first by bidders, then today and later by start", () => {
    const quiet = drop({ status: "LIVE", registeredCount: 40, startAt: at(0, 13) });
    const busy = drop({ status: "PAUSED", registeredCount: 1284, startAt: at(0, 14) });
    const late = drop({ startAt: at(0, 21) });
    const early = drop({ startAt: at(0, 20) });
    const sat = drop({ startAt: at(3, 20) });
    const tomorrow = drop({ startAt: at(1, 19, 30) });
    const week = weekOf([quiet, busy], [late, sat, early, tomorrow], { nowMs: NOW, heard: none });
    expect(week.live.map((d) => d.id)).toEqual([busy.id, quiet.id]);
    expect(week.today.map((d) => d.id)).toEqual([early.id, late.id]);
    expect(week.later.map((d) => d.id)).toEqual([tomorrow.id, sat.id]);
  });

  it("ends day 6 at Addis midnight: 23:59 on day 6 is in, 00:00 on day 7 is out", () => {
    const lastIn = drop({ startAt: at(6, 23, 59) });
    const firstOut = drop({ startAt: at(7, 0, 0) });
    const week = weekOf([], [lastIn, firstOut], { nowMs: NOW, heard: none });
    expect(week.later.map((d) => d.id)).toEqual([lastIn.id]);
  });

  it("keeps a start already passed but not live yet in today (Starting…)", () => {
    const due = drop({ startAt: at(0, 14, 0) });
    const overdue = drop({ startAt: at(-1, 23, 0) });
    expect(weekOf([], [due, overdue], { nowMs: NOW, heard: none }).today).toHaveLength(2);
  });

  it("leaves out ended rows, and takes the live copy of a drop in both lists", () => {
    const ended = drop({ status: "AWARDED" });
    const cancelled = drop({ status: "CANCELLED" });
    const both = drop({ status: "LIVE", startAt: at(0, 14) });
    const week = weekOf([both], [{ ...both, status: "SCHEDULED" }, ended, cancelled], {
      nowMs: NOW,
      heard: none,
    });
    expect(week.live.map((d) => d.id)).toEqual([both.id]);
    expect(week.today).toEqual([]);
  });

  it("moves a row the live store patched LIVE out of today (the started event, AC6)", () => {
    const started = drop({ status: "LIVE", startAt: at(0, 14, 45) }); // still in the upcoming list
    const week = weekOf([], [started], { nowMs: NOW, heard: none });
    expect(week.live.map((d) => d.id)).toEqual([started.id]);
  });

  it("takes a followed card's heard word only when it moves the row on, and never goes back", () => {
    const tv = drop({ startAt: at(0, 14, 45) });
    const closed = drop({ status: "AWARDED" });
    const paused = drop({ status: "LIVE", startAt: at(0, 13) });
    const gone = drop({ status: "LIVE", startAt: at(0, 12) });
    const heard = new Map<string, HeardWord>([
      [tv.id, "LIVE"],
      [closed.id, "LIVE"], // an older word: the row's end wins
      [paused.id, "PAUSED"], // the same step: the row stands (an old word never outlives a newer row)
      [gone.id, ENDED], // the card heard it end
    ]);
    const week = weekOf([paused, gone], [tv, closed], { nowMs: NOW, heard });
    expect(week.live.map((d) => [d.id, d.status])).toEqual([
      [paused.id, "LIVE"],
      [tv.id, "LIVE"],
    ]);
  });

  it("movesOn: only a word strictly further on than the row's", () => {
    expect(movesOn("LIVE", "SCHEDULED")).toBe(true);
    expect(movesOn(ENDED, "PAUSED")).toBe(true);
    expect(movesOn("AWARDED", "LIVE")).toBe(true);
    expect(movesOn("PAUSED", "LIVE")).toBe(false);
    expect(movesOn("SCHEDULED", "SCHEDULED")).toBe(false);
    expect(movesOn("LIVE", "NO_WINNER")).toBe(false);
  });
});

describe("tonight: the heading's word (AC3)", () => {
  it("says Tonight when every drop starts at 17:00 Addis or later", () => {
    expect(tonight([drop({ startAt: at(0, 17) }), drop({ startAt: at(0, 20) })])).toBe(true);
  });
  it("says Today when one starts before 17:00", () => {
    expect(tonight([drop({ startAt: at(0, 16, 59) }), drop({ startAt: at(0, 20) })])).toBe(false);
  });
});

describe("laterDays: one section per day past 8 (AC3)", () => {
  it("keeps one section up to 8 drops", () => {
    const later = Array.from({ length: 8 }, (_, i) => drop({ startAt: at(1 + (i % 6), 20) }));
    expect(laterDays(later, NOW)).toBeNull();
  });
  it("splits 9 drops by Addis day, in day order", () => {
    const later = [
      ...Array.from({ length: 5 }, () => drop({ startAt: at(1, 20) })),
      ...Array.from({ length: 3 }, () => drop({ startAt: at(2, 20) })),
      drop({ startAt: at(6, 23, 30) }),
    ];
    expect(laterDays(later, NOW)?.map(({ day, drops }) => [day, drops.length])).toEqual([
      [1, 5],
      [2, 3],
      [6, 1],
    ]);
  });
});

describe("chips (AC4)", () => {
  const phone = drop({ category: "PHONE", isRegistered: true });
  const phone2 = drop({ category: "PHONE", startAt: at(2, 20) });
  const tv = drop({ category: "TV", status: "LIVE", startAt: at(0, 14) });
  const kit = drop({ kind: "KIT", category: "GAMING", startAt: at(4, 20), isRegistered: true });
  const kit2 = drop({ kind: "KIT", category: "BARBER", startAt: at(6, 20) });
  const week = weekOf([tv], [phone, phone2, kit, kit2], { nowMs: NOW, heard: none });

  it("counts the loaded week: All, Kits, categories by count, Joined signed in", () => {
    expect(chipsOf(week, { signedIn: true })).toEqual([
      { type: "all", count: 5 },
      { type: "kit", count: 2 },
      { type: "phone", count: 2 },
      { type: "tv", count: 1 },
      { type: "joined", count: 2 },
    ]);
  });

  it("leaves out Joined without a session, and every chip at 0", () => {
    const products = weekOf([], [phone2], { nowMs: NOW, heard: none });
    expect(chipsOf(products, { signedIn: false })).toEqual([
      { type: "all", count: 1 },
      { type: "phone", count: 1 },
    ]);
    expect(chipsOf(products, { signedIn: true }).some((chip) => chip.type === "joined")).toBe(
      false,
    );
    // Rows that say joined, without a session (the session decides, not the rows).
    expect(chipsOf(week, { signedIn: false }).some((chip) => chip.type === "joined")).toBe(false);
  });

  it("filters every section by the chip", () => {
    const kits = filterWeek(week, "kit");
    expect([...kits.live, ...kits.today, ...kits.later].map((d) => d.id)).toEqual([
      kit.id,
      kit2.id,
    ]);
    const joined = filterWeek(week, "joined");
    expect(inView(joined).map((d) => d.id)).toEqual([phone.id, kit.id]);
    expect(inView(filterWeek(week, "tv")).map((d) => d.id)).toEqual([tv.id]);
  });

  it("reads the URL's type, an unknown one as All, and writes All as no param", () => {
    expect(typeFrom("kit")).toBe("kit");
    expect(typeFrom("joined")).toBe("joined");
    expect(typeFrom("phone")).toBe("phone");
    expect(typeFrom("rockets")).toBe("all");
    expect(typeFrom(null)).toBe("all");
    expect(typeParam("all")).toBeNull();
    expect(typeParam("tv")).toBe("tv");
  });
});

describe("trustShown (AC2)", () => {
  const terms = { entryFeeSantim: 1000, maxSpendSantim: 16_800 };
  it("shows when every drop in view has the default figures", () => {
    expect(trustShown([drop(), drop({ kind: "KIT" })], terms)).toBe(true);
  });
  it("hides on a mixed view: one drop's entry or max differs", () => {
    expect(trustShown([drop(), drop({ entryFeeSantim: 2000 })], terms)).toBe(false);
    expect(trustShown([drop(), drop({ maxSpendSantim: 20_000 })], terms)).toBe(false);
  });
  it("hides with no drop in view, no answer, or a free default", () => {
    expect(trustShown([], terms)).toBe(false);
    expect(trustShown([drop()], undefined)).toBe(false);
    expect(trustShown([drop({ entryFeeSantim: 0 })], { ...terms, entryFeeSantim: 0 })).toBe(false);
  });
  it("judges only the drops the chip shows", () => {
    const odd = drop({ kind: "KIT", maxSpendSantim: 30_000 });
    const week = weekOf([], [drop(), odd], { nowMs: NOW, heard: none });
    expect(trustShown(inView(filterWeek(week, "all")), terms)).toBe(false);
    expect(trustShown(inView(filterWeek(week, "phone")), terms)).toBe(true);
  });
});
