import { describe, expect, it } from "vitest";
import { parseResult, resultHref } from "./practice-result";

const read = (href: string) => parseResult(new URL(href, "https://drop.test").searchParams);

describe("a practice round's figures in Done's URL (F110 plan D3)", () => {
  it("round-trips a win and a loss", () => {
    expect(resultHref({ won: true, bids: 6, seconds: 63 })).toBe(
      "/practice/done/?r=won&bids=6&s=63",
    );
    expect(read(resultHref({ won: true, bids: 6, seconds: 63 }))).toEqual({
      won: true,
      bids: 6,
      seconds: 63,
    });
    expect(read(resultHref({ won: false, bids: 0, seconds: 41 }))).toEqual({
      won: false,
      bids: 0,
      seconds: 41,
    });
  });

  it("opened bare, or figures the app never writes: none", () => {
    expect(read("/practice/done/")).toBeNull();
    expect(read("/practice/done/?r=won&bids=0&s=40")).toBeNull();
    expect(read("/practice/done/?r=tie&bids=2&s=40")).toBeNull();
    expect(read("/practice/done/?r=won&bids=-1&s=40")).toBeNull();
    expect(read("/practice/done/?r=won&bids=2.5&s=40")).toBeNull();
    expect(read("/practice/done/?r=won&bids=100&s=40")).toBeNull();
    expect(read("/practice/done/?r=lost&bids=2&s=99999")).toBeNull();
    expect(read("/practice/done/?r=lost&bids=2")).toBeNull();
  });
});
