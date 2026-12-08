import type { BidRow } from "@drop/live";
import { describe, expect, it } from "vitest";
import { lastTaps } from "./last-taps";

const NOW = Date.parse("2026-12-08T17:00:00.000Z");
const row = (seq: number, handle: string, secondsAgo: number, phoneMask?: string): BidRow => ({
  seq,
  handle,
  at: new Date(NOW - secondsAgo * 1000).toISOString(),
  ...(phoneMask ? { phoneMask } : {}),
});

describe("lastTaps (F95 plan D8, C11)", () => {
  it("keeps the newest three rows, in the room's order (newest first)", () => {
    const rows = [row(9, "Meron_19", 2), row(8, "Abel_77", 9), row(7, "Selam_42", 14), row(6, "Old", 30)];
    expect(lastTaps(rows, null, NOW).map((tap) => tap.seq)).toEqual([9, 8, 7]);
  });

  it("marks the user's own taps by their handle", () => {
    const taps = lastTaps([row(9, "Meron_19", 2), row(8, "Selam_42", 9)], "Selam_42", NOW);
    expect(taps.map((tap) => tap.you)).toEqual([false, true]);
  });

  it("says seconds under a minute, whole minutes after, never below zero", () => {
    const taps = lastTaps([row(3, "a", 2), row(2, "b", 125), row(1, "c", -3)], null, NOW);
    expect(taps.map((tap) => tap.ago)).toEqual([
      { unit: "s", n: 2 },
      { unit: "m", n: 2 },
      { unit: "s", n: 0 },
    ]);
  });

  it("shows handles only: a phone mask is never carried", () => {
    const [tap] = lastTaps([row(1, "Meron_19", 1, "+251 9•• ••• 123")], null, NOW);
    expect(JSON.stringify(tap)).not.toContain("251");
  });

  it("has nothing before the room's snapshot", () => {
    expect(lastTaps(undefined, null, NOW)).toEqual([]);
  });
});
