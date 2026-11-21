import { afterEach, describe, expect, it, vi } from "vitest";
import { haptic } from "./haptics";

describe("haptic", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("one short pulse when a bid is placed, two when outbid", () => {
    const vibrate = vi.fn(() => true);
    vi.stubGlobal("navigator", { vibrate });
    haptic("placed");
    expect(vibrate).toHaveBeenLastCalledWith(30);
    haptic("outbid");
    expect(vibrate).toHaveBeenLastCalledWith([30, 80, 30]);
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it("no vibrate (iOS, a desktop browser), no call and no throw", () => {
    vi.stubGlobal("navigator", {});
    expect(() => haptic("outbid")).not.toThrow();
  });

  it("a WebView whose vibrate throws doesn't break the bid", () => {
    vi.stubGlobal("navigator", {
      vibrate: () => {
        throw new Error("blocked");
      },
    });
    expect(() => haptic("placed")).not.toThrow();
  });
});
