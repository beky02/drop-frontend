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
  });
});
