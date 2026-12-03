import { describe, expect, it } from "vitest";
import { maskedOwn } from "./own-number";

describe("maskedOwn: the user's own number, the contract's phoneMaskedOwn form (F66a, review Q6)", () => {
  it.each([
    ["+251912345142", "+251 9•• ••• 142"],
    ["+251700000389", "+251 7•• ••• 389"],
  ])("%s → %s, on one line", (e164, shown) => {
    expect(maskedOwn(e164)).toBe(shown.replaceAll(" ", "\u00a0"));
  });

  it.each(["0912345142", "251912345142", "+25191234514", "+2519123451420", "+251 912 345 142", ""])(
    "%s, not E.164 as the contract sends it: none (the screen names no number)",
    (e164) => {
      expect(maskedOwn(e164)).toBeNull();
    },
  );
});
