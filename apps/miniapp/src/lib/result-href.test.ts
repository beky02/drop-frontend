import { describe, expect, it } from "vitest";
import { resultHref } from "./result-href";

describe("resultHref (F101): a finished drop's bid log, by code", () => {
  it("opens today's bid log page with the normalised code", () => {
    expect(resultHref({ code: "DR-7K2Q9" })).toBe("/drop/bids/?code=DR-7K2Q9");
    expect(resultHref({ code: "dr7k2q9" })).toBe("/drop/bids/?code=DR-7K2Q9");
  });

  it("no code, no link", () => {
    expect(resultHref({ code: null })).toBeNull();
    expect(resultHref({})).toBeNull();
    expect(resultHref({ code: "not a code" })).toBeNull();
  });
});
