import { describe, expect, it } from "vitest";
import { A4B_PRESETS_SANTIM, presetFor } from "./preset";

describe("presetFor: A4b's top-up, the shortfall rounded up to the next preset (TDD §5.5)", () => {
  it("offers ETB 50, 100 and 200 (design-spec A4b)", () => {
    expect(A4B_PRESETS_SANTIM).toEqual([5000, 10000, 20000]);
  });

  it("picks the smallest preset that covers the shortfall", () => {
    expect(presetFor(400)).toBe(5000); // A4b: ETB 4 more → ETB 50
    expect(presetFor(1)).toBe(5000);
    expect(presetFor(5000)).toBe(5000); // exactly a preset
    expect(presetFor(5001)).toBe(10000);
    expect(presetFor(15000)).toBe(20000);
  });

  it("above the largest preset: the largest (the server asks again if it isn't enough)", () => {
    expect(presetFor(25000)).toBe(20000);
  });

  it("no shortfall in the answer (the field is optional): the smallest preset", () => {
    expect(presetFor(undefined)).toBe(5000);
  });
});
