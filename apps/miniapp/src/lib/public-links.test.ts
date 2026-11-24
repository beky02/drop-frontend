import { describe, expect, it } from "vitest";
import { publicLinks } from "./public-links";

const D2 = "d0000000-0000-4000-8000-0000000000d2";

describe("publicLinks (F10b D5): the API's base and the contract's paths, nothing else", () => {
  const links = publicLinks("https://api.drop.et/v1");

  it("builds the log CSV, the drop's terms and a day's root on the configured base", () => {
    expect(links.logCsv(D2)).toBe(`https://api.drop.et/v1/public/drops/${D2}/log.csv`);
    expect(links.dropTerms(D2)).toBe(`https://api.drop.et/v1/drops/${D2}`);
    expect(links.dailyRoot("2026-11-17")).toBe(
      "https://api.drop.et/v1/public/hash/daily/2026-11-17",
    );
    // A trailing slash on the base doesn't double.
    expect(publicLinks("http://localhost:8000/v1/").logCsv(D2)).toBe(
      `http://localhost:8000/v1/public/drops/${D2}/log.csv`,
    );
  });

  it("refuses an id or a date the contract wouldn't take: no link is built from them", () => {
    for (const id of [
      "",
      "../x",
      "%2e%2e",
      `${D2}/../../admin`,
      `${D2}?x=1`,
      "javascript:alert(1)",
    ]) {
      expect(() => links.logCsv(id)).toThrow(RangeError);
      expect(() => links.dropTerms(id)).toThrow(RangeError);
    }
    for (const date of ["", "2026-1-1", "2026-11-17/..", "17-11-2026", "2026-11-17T00:00"]) {
      expect(() => links.dailyRoot(date)).toThrow(RangeError);
    }
  });

  it("refuses a base that isn't an http(s) URL", () => {
    for (const base of [
      "javascript:alert(1)//",
      "//api.drop.et/v1",
      "api.drop.et/v1",
      "data:text/html,x",
    ]) {
      expect(() => publicLinks(base)).toThrow(RangeError);
    }
  });
});
