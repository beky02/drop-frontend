// F33 AC 1: what A2 shows and sends for each way a number gets typed or pasted.
import { describe, expect, it } from "vitest";
import { readPhone } from "./phone";

const LEADING = ["9", "7"];

describe("readPhone (AC 1)", () => {
  it.each([
    "911234142",
    "0911234142",
    "+251911234142",
    "251911234142",
    "911 234 142",
    " +251 91-123-4142 ",
  ])("%s shows 911 234 142 and sends +251911234142", (typed) => {
    expect(readPhone(typed, LEADING)).toEqual({
      shown: "911 234 142",
      phone: "+251911234142",
      wrong: false,
    });
  });

  it.each([
    ["812345678", "812 345 678"],
    ["91234", "912 34"],
  ])("%s is shown as typed and can't be sent", (typed, shown) => {
    const read = readPhone(typed, LEADING);
    expect(read).toMatchObject({ shown, phone: null });
  });

  it("the error shows once the digits can't make a number: a wrong first digit at once, a short one never", () => {
    expect(readPhone("8", LEADING).wrong).toBe(true);
    expect(readPhone("812345678", LEADING).wrong).toBe(true);
    expect(readPhone("91234", LEADING).wrong).toBe(false); // still typing
    expect(readPhone("", LEADING).wrong).toBe(false);
  });

  it("a tenth digit is dropped, and a 7 number works where /config allows it", () => {
    expect(readPhone("9112341420", LEADING)).toMatchObject({
      shown: "911 234 142",
      phone: "+251911234142",
    });
    expect(readPhone("712345678", LEADING).phone).toBe("+251712345678");
    expect(readPhone("712345678", ["9"])).toMatchObject({ phone: null, wrong: true });
  });
});
