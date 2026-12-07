// F90b: the prize content of contract 0.13.45 (B36) read as possibly absent (staging answers 0.13.44 until the owner's
// redeploy), and when the when card says how many joined in the last hour.
import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { DISPLAY_UNTIL_CONFIG, joinedLastHour, kitRow, prizeContent } from "./content";

type Drop = Pick<Schemas["DropDetail"], "status" | "joinedLastHour">;
const upcoming = (joined: number): Drop => ({ status: "SCHEDULED", joinedLastHour: joined });
const OFF = { launchMode: false, minPlayersToShow: 50 };
const ON = { launchMode: true, minPlayersToShow: 50 };

describe("prizeContent: a 0.13.44 answer has none of B36's members", () => {
  it("absent members read as no content, never a crash", () => {
    const old = { name: "LG TV" } as unknown as Schemas["Product"];
    expect(prizeContent(old)).toEqual({
      description: null,
      keyFacts: [],
      highlights: [],
      businessIdeas: [],
      imagesSmall: [],
    });
  });

  it("a blank description is none; a given one is kept as sent, its line breaks too", () => {
    const blank = { description: "  \n " } as unknown as Schemas["Product"];
    expect(prizeContent(blank).description).toBeNull();
    const two = { description: "Line one.\nLine two." } as unknown as Schemas["Product"];
    expect(prizeContent(two).description).toBe("Line one.\nLine two.");
  });
});

describe("kitRow: a kit item's note, value and picture", () => {
  it("the value is the row's total as sent (2 × PS5 = 13600000), never multiplied by qty", () => {
    expect(kitRow({ qty: 2, name: "PlayStation 5", valueSantim: 13_600_000 }).valueSantim).toBe(
      13_600_000,
    );
  });

  it("absent or null members are none; only an https picture is kept", () => {
    expect(kitRow({ qty: 1, name: "Chair" })).toEqual({
      note: null,
      valueSantim: null,
      imageSmall: null,
    });
    expect(
      kitRow({ qty: 1, name: "Chair", note: " ", imageSmall: "http://cdn.drop.test/a.webp" }),
    ).toEqual({ note: null, valueSantim: null, imageSmall: null });
    expect(
      kitRow({
        qty: 1,
        name: "Chair",
        note: "Leather",
        imageSmall: "https://cdn.drop.test/a.webp",
      }),
    ).toEqual({ note: "Leather", valueSantim: null, imageSmall: "https://cdn.drop.test/a.webp" });
  });
});

describe("joinedLastHour: the count, or null when the when card shows none", () => {
  it("an upcoming drop's count above 0", () => {
    expect(joinedLastHour(upcoming(318), 2140, OFF)).toBe(318);
    expect(joinedLastHour({ status: "DRAFT", joinedLastHour: 4 }, 10, OFF)).toBe(4);
  });

  it("none at 0, and none from a 0.13.44 answer that lacks it", () => {
    expect(joinedLastHour(upcoming(0), 2140, OFF)).toBeNull();
    expect(joinedLastHour({ status: "SCHEDULED" } as Drop, 2140, OFF)).toBeNull();
  });

  it("launch mode: hidden while the drop's players are under the threshold; the drop's size decides, not the count", () => {
    expect(joinedLastHour(upcoming(12), 49, ON)).toBeNull();
    expect(joinedLastHour(upcoming(12), 50, ON)).toBe(12);
    expect(joinedLastHour(upcoming(12), 49, OFF)).toBe(12);
  });

  it("until /config answers, judged as launch mode on with 50", () => {
    expect(DISPLAY_UNTIL_CONFIG).toEqual({ launchMode: true, minPlayersToShow: 50 });
    expect(joinedLastHour(upcoming(12), 49, DISPLAY_UNTIL_CONFIG)).toBeNull();
  });

  it("never on a running or ended drop (the board's live card has the last taps there)", () => {
    for (const status of ["LIVE", "PAUSED", "AWARDED", "NO_WINNER", "CANCELLED"] as const) {
      expect(joinedLastHour({ status, joinedLastHour: 318 }, 2140, OFF)).toBeNull();
    }
  });
});
