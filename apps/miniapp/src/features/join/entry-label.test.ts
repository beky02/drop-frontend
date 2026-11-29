// F12c: Free only by the server's own figure; a missing one (no read yet, a null `entryPaidSantim`) keeps the paid line.
import { describe, expect, it } from "vitest";
import { isFreeEntry } from "./entry-label";

describe("isFreeEntry (F12c AC 3)", () => {
  it("is free only at exactly 0 santim", () => {
    expect(isFreeEntry(0)).toBe(true);
    for (const santim of [1, 1000, null, undefined]) expect(isFreeEntry(santim)).toBe(false);
  });
});
