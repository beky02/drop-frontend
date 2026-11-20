import { describe, expect, it } from "vitest";
import { maskMsisdn } from "./phone";

describe("maskMsisdn", () => {
  it.each([
    "+251912345142",
    "251912345142",
    "0912345142",
    "912345142",
    "+251 91 234 5142",
    "+251-912-345-142",
    "(+251) 912 345 142",
  ])("masks all but the first and last two digits: %s", (msisdn) => {
    expect(maskMsisdn(msisdn)).toBe("+251 9•• ••• •42");
  });

  it("keeps the first national digit, whatever it is", () => {
    expect(maskMsisdn("0712345607")).toBe("+251 7•• ••• •07");
  });

  it("never reveals more than three digits of the number", () => {
    const masked = maskMsisdn("+251912345142")!;
    expect(masked.replace("+251", "").replace(/\D/g, "")).toBe("942");
  });

  it.each([
    "",
    "12345",
    "91234514",
    "091234514",
    "+251 91234514",
    "+2510912345142",
    "+25191234514299",
    "+1 912 345 142",
    "09123451x2",
    "abc",
  ])("returns null for an unreadable number: %j", (msisdn) => {
    expect(maskMsisdn(msisdn)).toBeNull();
  });
});
