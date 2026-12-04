// The links `/config` gives are shown only when safe (F10a SEC1): `https:` URLs, and since F70 a path on this origin
// (the fallback config's own /legal pages). Anything else is plain text.
import { describe, expect, it } from "vitest";
import { safeHttps } from "./safe-https";

describe("safeHttps", () => {
  it.each([
    ["https://drop.et/en/terms", "https://drop.et/en/terms"],
    ["/legal/terms?lang=am", "/legal/terms?lang=am"],
    ["/legal/privacy?lang=en#data", "/legal/privacy?lang=en#data"],
  ])("%s is a link", (url, href) => {
    expect(safeHttps(url)).toBe(href);
  });

  it.each([
    undefined,
    "",
    "http://drop.test/privacy",
    "javascript:alert(1)",
    "data:text/html,hi",
    "//evil.example/terms",
    "/\\evil.example/terms",
    "/\t/evil.example/terms",
    "legal/terms",
    "not a url",
  ])("%s isn't (plain text)", (url) => {
    expect(safeHttps(url)).toBeNull();
  });
});
