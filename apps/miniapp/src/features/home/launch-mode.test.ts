// F83 AC 2 (plan D4): launch mode's threshold, as Home's cards, hero and final card apply it.
import { describe, expect, it } from "vitest";
import { showsCount, UNTIL_CONFIG } from "./launch-mode";

const on = { launchMode: true, minPlayersToShow: 50 };
const off = { launchMode: false, minPlayersToShow: 50 };

describe("launch mode's player counts (F83 plan D4)", () => {
  it("launch mode on: below the threshold hidden, at it and over shown", () => {
    expect(showsCount(49, "LIVE", on)).toBe(false);
    expect(showsCount(49, "SCHEDULED", on)).toBe(false);
    expect(showsCount(49, null, on)).toBe(false);
    expect(showsCount(50, "LIVE", on)).toBe(true);
    expect(showsCount(1284, "SCHEDULED", on)).toBe(true);
  });

  it("launch mode off: a small count shows once the drop runs, and stays hidden on a drop not started (BACKEND §6)", () => {
    expect(showsCount(3, "LIVE", off)).toBe(true);
    expect(showsCount(3, null, off)).toBe(true);
    expect(showsCount(3, "SCHEDULED", off)).toBe(false);
    expect(showsCount(50, "SCHEDULED", off)).toBe(true);
  });

  it("never 0 players, whatever the threshold", () => {
    expect(showsCount(0, "LIVE", { launchMode: false, minPlayersToShow: 0 })).toBe(false);
    expect(showsCount(0, null, off)).toBe(false);
  });

  it("until /config answers: as launch mode with 50", () => {
    expect(UNTIL_CONFIG).toEqual(on);
  });
});
