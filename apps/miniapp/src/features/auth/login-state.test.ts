// F33 (contract-keeper C1): the server's clock from an answer's X-Server-Time — epoch ms, offset taken at the round
// trip's middle (the contract's `serverTime − (sentAt + rtt/2)`).
import { describe, expect, it } from "vitest";
import { serverOffsetMs } from "./login-state";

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
