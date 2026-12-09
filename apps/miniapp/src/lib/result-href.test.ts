import { describe, expect, it } from "vitest";
import { resultHref } from "./result-href";

describe("resultHref (F101, F103): a finished drop's public Winner page, by code", () => {
  it("opens the Winner page with the normalised code", () => {
    expect(resultHref({ code: "DR-7K2Q9" })).toBe("/winner/?code=DR-7K2Q9");
    expect(resultHref({ code: "dr7k2q9" })).toBe("/winner/?code=DR-7K2Q9");
  });

  it("no code, no link", () => {
    expect(resultHref({ code: null })).toBeNull();
    expect(resultHref({})).toBeNull();
    expect(resultHref({ code: "not a code" })).toBeNull();
  });
});
