// The double tap's window after "Pay & join" (F66a): at most DOUBLE_TAP_MS, whatever the phone's wall clock does
// meanwhile (F72, F12h review m2: a network time fix on 3G can move it back by minutes).
import { afterEach, describe, expect, it, vi } from "vitest";
import { DOUBLE_TAP_MS, doubleTapLeft, forgetPayTap, markPayTap } from "./pay-tap";

afterEach(() => {
  vi.restoreAllMocks();
  forgetPayTap();
});

describe("the tap latch", () => {
  it("no Pay tap: nothing to wait for", () => {
    expect(doubleTapLeft()).toBe(0);
  });

  it("right after the tap: at most the window", () => {
    markPayTap();
    expect(doubleTapLeft()).toBeGreaterThan(0);
    expect(doubleTapLeft()).toBeLessThanOrEqual(DOUBLE_TAP_MS);
  });

  it("a wall clock moved back an hour after the tap never holds the latch past the window", () => {
    const realNow = Date.now();
    vi.spyOn(Date, "now").mockReturnValue(realNow);
    markPayTap();
    vi.spyOn(Date, "now").mockReturnValue(realNow - 3_600_000);
    expect(doubleTapLeft()).toBeLessThanOrEqual(DOUBLE_TAP_MS);
  });

  it("the window passes on the monotonic clock", () => {
    let at = 1_000;
    vi.spyOn(performance, "now").mockImplementation(() => at);
    markPayTap();
    at += DOUBLE_TAP_MS - 100;
    expect(doubleTapLeft()).toBe(100);
    at += 100;
    expect(doubleTapLeft()).toBe(0);
  });
});
