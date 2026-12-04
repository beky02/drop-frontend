import { describe, expect, it } from "vitest";
import { maskMsisdn, maskOwnMsisdn, normalizeMsisdn } from "./phone";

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

describe("normalizeMsisdn", () => {
  it.each([
    ["+251912345678", "+251912345678"],
    ["251912345678", "+251912345678"],
    ["00251912345678", "+251912345678"],
    ["0912345678", "+251912345678"],
    ["912345678", "+251912345678"],
    ["0712345678", "+251712345678"],
    ["0912 345 678", "+251912345678"],
    ["+251 91 234 5678", "+251912345678"],
    ["+251-912-345-678", "+251912345678"],
    ["(+251) 912.345.678", "+251912345678"],
    ["  0912345678  ", "+251912345678"],
  ])("reads %j as the contract's E.164 form", (typed, e164) => {
    expect(normalizeMsisdn(typed)).toBe(e164);
  });

  it("always answers the contract's pattern", () => {
    expect(normalizeMsisdn("0712 345 678")).toMatch(/^\+251[79][0-9]{8}$/);
  });

  it.each([
    "",
    "12345",
    "0812345678", // not a mobile number: 8 is no operator's
    "0112345678", // a landline
    "091234567", // a digit short
    "09123456789", // a digit long
    "+2510912345678", // the trunk 0 after the country code
    "+1 912 345 678",
    "09123x5678",
    "\u1369\u136a\u136b", // Ethiopic numerals are not digits a number is typed in
    "٠٩١٢٣٤٥٦٧٨", // Arabic-Indic digits: the contract wants ASCII
    "+251+912345678",
  ])("refuses %j", (typed) => {
    expect(normalizeMsisdn(typed)).toBeNull();
  });
});

// F70 (moved from the claim screen, F66a review Q6): the user's own number on their own screen, the contract's
// `phoneMaskedOwn` form; never the masked-for-others form; E.164 only, as the contract sends it.
describe("maskOwnMsisdn", () => {
  it.each([
    ["+251912345142", "+251 9•• ••• 142"],
    ["+251700000389", "+251 7•• ••• 389"],
  ])("%s → %s", (e164, shown) => {
    expect(maskOwnMsisdn(e164)).toBe(shown);
  });

  it.each(["0912345142", "251912345142", "+25191234514", "+2519123451420", "+251 912 345 142", ""])(
    "%s, not E.164 as the contract sends it: none (the screen names no number)",
    (e164) => {
      expect(maskOwnMsisdn(e164)).toBeNull();
    },
  );
});
