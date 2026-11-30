// F12e review Q3: the "Lighthouse mobile" profile is Lighthouse's own mobileSlow4G under DevTools throttling (its
// constants: requestLatencyMs 150 × 3.75, downloadThroughputKbps 1638.4 × 0.9, uploadThroughputKbps 750 × 0.9, sent to
// CDP as kbps × 1024 / 8), and "Slow 3G" is DevTools' own preset (400 ms × 5, 500 kbit/s × 0.8 each way).
import { describe, expect, it } from "vitest";
import { PROFILES } from "./lowend";

describe("the low-end profiles", () => {
  it("Lighthouse mobile: mobileSlow4G's DevTools throttling", () => {
    expect(PROFILES["lighthouse-mobile"]).toMatchObject({
      latency: 562.5,
      down: (1638.4 * 0.9 * 1024) / 8,
      up: (750 * 0.9 * 1024) / 8,
    });
  });

  it("Slow 3G: DevTools' preset", () => {
    expect(PROFILES["slow-3g"]).toMatchObject({ latency: 2000, down: 50_000, up: 50_000 });
  });
});
