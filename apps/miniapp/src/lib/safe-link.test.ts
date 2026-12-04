// The links `/config` gives are shown only when safe (F10a SEC1): `https:` URLs, and since F70 a path that stays on this
// origin (the fallback config's own /legal pages). Anything else is plain text.
import { describe, expect, it } from "vitest";
import { safeLinkHref } from "./safe-link";

describe("safeLinkHref", () => {
  it.each([
    ["https://drop.et/en/terms", "https://drop.et/en/terms"],
    ["/legal/terms?lang=am", "/legal/terms?lang=am"],
    ["/legal/privacy?lang=en#data", "/legal/privacy?lang=en#data"],
  ])("%s is a link", (url, href) => {
    expect(safeLinkHref(url)).toBe(href);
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
    // Dot segments resolve away and leave `//host` (review SEC1).
    "/.//evil.example/terms",
    "/%2e//evil.example",
    "/legal/..//evil.example",
    "legal/terms",
    "not a url",
  ])("%s isn't (plain text)", (url) => {
    expect(safeLinkHref(url)).toBeNull();
  });
});
