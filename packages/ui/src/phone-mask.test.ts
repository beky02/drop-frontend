import { describe, expect, it } from "vitest";
import { shownMask } from "./phone-mask";

const NBSP = " ";

describe("shownMask", () => {
  it("the API's mask, as given, with no-break spaces so it never splits", () => {
    expect(shownMask("+251 9•• ••• •42")).toBe(["+251", "9••", "•••", "•42"].join(NBSP));
  });

  it("no mask (the bidder didn't opt in) is null: the caller shows number hidden", () => {
    expect(shownMask(null)).toBeNull();
    expect(shownMask(undefined)).toBeNull();
    expect(shownMask("")).toBeNull();
  });

  it("anything that isn't masked is null, never shown: a full number, too many digits, no mask dots", () => {
    expect(shownMask("+251 911 234 542")).toBeNull();
    expect(shownMask("0911234542")).toBeNull();
    expect(shownMask("+251 91• ••• •42")).toBeNull(); // 7 digits: more than the mask shows
    expect(shownMask("+251 9•• ••• 542")).toBeNull();
    expect(shownMask("+٢٥١ ٩١١ ٢٣٤ ٥٤٢ •")).toBeNull(); // digits of any script count
    expect(shownMask("+፪፭፩ ፱፩፩ ፪፫፬ ፭፬፪ •")).toBeNull(); // Ethiopic numerals too (security SEC1)
    expect(shownMask("+251 ⁹¹¹ ²³⁴ ⁵⁴² •")).toBeNull(); // and superscripts
  });

  it("the digits must be where a mask keeps them: the country code, then at most 3 of the 9 national digits", () => {
    // Each of these keeps 6 of the 9 national digits: about 1,000 candidates instead of a million (security SEC2).
    expect(shownMask("911 234 •••")).toBeNull();
    expect(shownMask("••• 234 542")).toBeNull();
    expect(shownMask("0911 23• •••")).toBeNull();
    // The contract's shape, and the same without the country code
    expect(shownMask("+251 9•• ••• •42")).not.toBeNull();
    expect(shownMask("9•• ••• •42")).not.toBeNull();
  });
});
