// I5's search (F34c): every word typed is in the question or its answer, whatever the case and spacing.
import { describe, expect, it } from "vitest";
import { matchesQuery } from "./faq";

describe("matchesQuery", () => {
  it("an empty search keeps every question", () => {
    expect(matchesQuery("", "Why is there an entry fee?")).toBe(true);
    expect(matchesQuery("   ", "Why is there an entry fee?")).toBe(true);
  });
  it("every word, in the question or the answer, any case", () => {
    expect(matchesQuery("ENTRY  fee", "Why is there an entry fee?")).toBe(true);
    expect(
      matchesQuery("fee winner", "Why is there an entry fee?", "…give the product to the winner."),
    ).toBe(true);
    expect(
      matchesQuery("fee refund", "Why is there an entry fee?", "…give the product to the winner."),
    ).toBe(false);
  });
  it("Amharic reads the same way", () => {
    expect(matchesQuery("ክፍያ", "የመግቢያ ክፍያ ለምን አለ?")).toBe(true);
    expect(matchesQuery("ሽልማት", "የመግቢያ ክፍያ ለምን አለ?")).toBe(false);
  });
});
