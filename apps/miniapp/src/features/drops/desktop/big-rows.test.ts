// F94 AC5 (scope 5): Live now and Tonight side by side while each has at most one card; one empty, the other takes the
// left column; more cards, each section its own row of two columns.
import { describe, expect, it } from "vitest";
import { bigRows } from "./big-rows";

describe("bigRows (F94 AC5)", () => {
  it("one live and one tonight: side by side", () => {
    expect(bigRows(1, 1)).toBe("paired");
  });

  it("one section empty and the other with one card: paired, so it sits in the left column", () => {
    expect(bigRows(1, 0)).toBe("paired");
    expect(bigRows(0, 1)).toBe("paired");
    expect(bigRows(0, 0)).toBe("paired");
  });

  it("more cards in either: each section its own row", () => {
    expect(bigRows(2, 1)).toBe("stacked");
    expect(bigRows(1, 3)).toBe("stacked");
    expect(bigRows(0, 2)).toBe("stacked");
    expect(bigRows(4, 0)).toBe("stacked");
  });
});
