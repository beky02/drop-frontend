import { describe, expect, it } from "vitest";
import { defaultConfig } from "../config/fixtures";
import { handleReason, heldByAnother } from "./store";

const rule = defaultConfig().handle;
const pattern = new RegExp(rule.pattern, "u");

describe("the handle rule (O13, drop-backend's handle_reason)", () => {
  it.each([
    ["Selam_42", null],
    ["ሰላም_42", null],
    ["Ab", "TOO_SHORT"],
    ["ሰላ", "TOO_SHORT"],
    ["ሰላም", null],
    ["A".repeat(17), "TOO_LONG"],
    ["A".repeat(16), null],
    ["Selam-42", "BAD_CHARACTERS"],
    ["_Selam", "BAD_CHARACTERS"],
    ["4Selam", "BAD_CHARACTERS"],
    ["Selam 42", "BAD_CHARACTERS"],
    ["Selamሰላም", "MIXED_SCRIPTS"],
    ["Selam123456", "NOT_ALLOWED"],
    ["Se1_2345_6", "NOT_ALLOWED"],
    ["Selam12345", null],
  ] as const)("%s → %s, and the /config pattern agrees", (handle, reason) => {
    expect(handleReason(handle, rule)).toBe(reason);
    // With no blocked words it says yes exactly when `GET /config`'s pattern does (drop-backend's docstring).
    expect(pattern.test(handle)).toBe(reason === null);
  });

  it("a blocked word anywhere, ignoring case and `_`, is NOT_ALLOWED (the demo blocks none)", () => {
    expect(handleReason("Big_Scam_1", rule, ["bigscam"])).toBe("NOT_ALLOWED");
    expect(handleReason("Big_Scam_1", rule)).toBeNull();
  });

  it("another account's handle ignoring case is taken; your own, in any case, isn't another's", () => {
    expect(heldByAnother("meron_19", "Selam_42", ["Meron_19"])).toBe(true);
    expect(heldByAnother("selam_42", "Selam_42", ["Selam_42", "Meron_19"])).toBe(false);
    expect(heldByAnother("Lidya_11", "Selam_42", ["Meron_19"])).toBe(false);
  });
});
