// F12g (quality QB1, F47b's review Q6): the real-backend smoke runs serially, so a failed step skips every step after it.
// "Don't show on Home" uses an account of its own and nothing after it needs it: it runs last, so its failure never costs
// the steps that prove the live drop's win (F50's Delivered pill, F52's Finished tab).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, test } from "vitest";

const source = readFileSync(join(import.meta.dirname, "live-backend.smoke.ts"), "utf8");
/** The smoke's step titles, in the order they run. */
const titles = [...source.matchAll(/^test\("([^"]+)"/gm)].map((match) => match[1]!);

describe("the real-backend smoke's order", () => {
  test("F47b's Don't show step is the last one, after the win's F50 and F52 steps", () => {
    expect(titles.length).toBeGreaterThan(20);
    expect(titles.at(-1)).toMatch(/^F47b: Don't show on Home/);
    const last = (prefix: string) => titles.findLastIndex((title) => title.startsWith(prefix));
    expect(last("F50: the account's win delivered")).toBeGreaterThan(-1);
    expect(last("F52: My drops' Finished tab")).toBeGreaterThan(-1);
  });
});
