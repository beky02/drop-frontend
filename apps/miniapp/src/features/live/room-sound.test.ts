// F28b plan D2: the room's tones — nothing before the first tap unlocks audio, the notes once it runs, and never a throw
// where the WebView has no Web Audio or refuses it.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { playTone, resetSoundForTests, unlockSound } from "./room-sound";

class FakeContext {
  static made = 0;
  state: "suspended" | "running" = "suspended";
  currentTime = 1;
  destination = {};
  started: number[] = [];
  constructor() {
    FakeContext.made += 1;
  }
  resume = vi.fn(async () => {
    this.state = "running";
  });
  createGain() {
    return {
      gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
      connect: (to: unknown) => to,
    };
  }
  createOscillator() {
    return {
      type: "",
      frequency: { value: 0 },
      connect: (to: unknown) => to,
      start: (at: number) => this.started.push(at),
      stop: vi.fn(),
    };
  }
}

let ctx: FakeContext | null = null;
beforeEach(() => {
  resetSoundForTests();
  FakeContext.made = 0;
  ctx = null;
  vi.stubGlobal(
    "AudioContext",
    vi.fn(function () {
      ctx = new FakeContext();
      return ctx;
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe("room-sound (F28b D2)", () => {
  it("before the first tap: no context made, nothing plays", () => {
    playTone("outbid");
    expect(FakeContext.made).toBe(0);
  });

  it("after the tap unlocks audio: outbid is two notes, the phase one", async () => {
    unlockSound();
    await Promise.resolve();
    expect(ctx!.state).toBe("running");
    playTone("outbid");
    expect(ctx!.started).toEqual([1, 1.12]);
    playTone("phase");
    expect(ctx!.started).toHaveLength(3);
    expect(FakeContext.made).toBe(1); // one context for the page
  });

  it("the WebView refuses to start audio: still suspended, nothing plays, no unhandled rejection (review Q3)", async () => {
    let resumed = 0;
    vi.stubGlobal(
      "AudioContext",
      vi.fn(function () {
        ctx = new FakeContext();
        // A plain function: vi.fn would itself handle the rejection it tracks.
        ctx.resume = (async () => {
          resumed += 1;
          throw new Error("NotAllowedError");
        }) as never;
        return ctx;
      }),
    );
    const unhandled = vi.fn();
    process.on("unhandledRejection", unhandled);
    unlockSound();
    await new Promise((resolve) => setTimeout(resolve, 0));
    process.off("unhandledRejection", unhandled);
    expect(unhandled).not.toHaveBeenCalled();
    expect(resumed).toBe(1);
    expect(ctx!.state).toBe("suspended");
    expect(() => playTone("phase")).not.toThrow();
    expect(ctx!.started).toEqual([]);
  });

  it("no Web Audio at all: unlock and play do nothing", () => {
    vi.stubGlobal("AudioContext", undefined);
    expect(() => unlockSound()).not.toThrow();
    expect(() => playTone("outbid")).not.toThrow();
  });
});
