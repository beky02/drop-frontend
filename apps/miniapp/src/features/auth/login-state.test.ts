// F33 (contract-keeper C1): the server's clock from an answer's X-Server-Time — epoch ms, offset taken at the round
// trip's middle (the contract's `serverTime − (sentAt + rtt/2)`).
import { describe, expect, it } from "vitest";
import { serverOffsetMs, signInWait } from "./login-state";

const answer = (header?: string) =>
  new Response(null, {
    status: 202,
    headers: header === undefined ? {} : { "X-Server-Time": header },
  });

describe("serverOffsetMs", () => {
  it("reads epoch ms and takes the offset at the round trip's middle", () => {
    const sentAt = 1_000_000;
    const receivedAt = 1_000_400; // a 400 ms round trip
    expect(serverOffsetMs(answer(String(1_000_200 + 3_600_000)), sentAt, receivedAt)).toBe(
      3_600_000,
    );
  });

  it("anything but epoch ms (none, an ISO date, text) is no offset", () => {
    for (const header of [undefined, "2026-11-29T10:00:00Z", "soon", "", "12.5e3x"]) {
      expect(serverOffsetMs(answer(header), 0, 100), String(header)).toBe(0);
    }
  });
});

// F48b (the owner, 30 Nov 2026: "Yes, use minutes"): a wait of a minute or more reads in minutes, rounded up; under a
// minute, the countdown. Whole seconds as the countdown has them (core-ts `formatCountdown` rounds up), so "1:00" never
// shows as a countdown.
describe("signInWait", () => {
  it.each([
    [40 * 60_000, { minutes: 40 }],
    [40 * 60_000 - 1_000, { minutes: 40 }], // 39:59, rounded up
    [61_000, { minutes: 2 }],
    [60_000, { minutes: 1 }],
    [59_001, { minutes: 1 }], // 60 whole seconds left, as the countdown would show 1:00
    [60 * 60_000, { minutes: 60 }], // never "1:00:00"
  ])("%i ms reads in minutes", (ms, expected) => {
    expect(signInWait(ms)).toEqual(expected);
  });

  it.each([
    [59_000, "0:59"],
    [45_000, "0:45"],
    [1, "0:01"],
    [0, "0:00"],
  ])("%i ms keeps the countdown", (ms, time) => {
    expect(signInWait(ms)).toEqual({ time });
  });
});
