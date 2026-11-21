// The estimator behind AC 2 (the end-to-end ±50 ms check runs through the client in client.test.ts).
import { describe, expect, it } from "vitest";
import { SYNC_WINDOW, createTimeSync } from "./time-sync";

const T = Date.UTC(2026, 10, 21, 17, 0, 0); // a client clock reading
const iso = (ms: number) => new Date(ms).toISOString();

/** A ping sent at `sentAt` (client clock), answered at `sentAt + up` (server clock = client + offset), received at
 * `sentAt + up + down`. */
function exchange(
  sync: ReturnType<typeof createTimeSync>,
  { sentAt, up, down, offset }: { sentAt: number; up: number; down: number; offset: number },
) {
  const t0 = sync.ping(sentAt);
  return sync.pong({ t0, serverTime: iso(sentAt + up + offset) }, sentAt + up + down);
}

describe("createTimeSync", () => {
  it("has no offset until a ping is answered", () => {
    const sync = createTimeSync();
    expect(sync.offsetMs).toBeNull();
    sync.ping(T);
    expect(sync.offsetMs).toBeNull();
  });

  it("takes serverTime − (t0 + rtt/2), rounded to whole ms", () => {
    const sync = createTimeSync();
    // 100 ms up, 101 ms down: rtt 201, half of it 100.5 → the estimate is 0.5 ms off the true 90,000.
    expect(exchange(sync, { sentAt: T, up: 100, down: 101, offset: 90_000 })).toBe(true);
    expect(sync.offsetMs).toBe(90_000); // 90,000 − 0.5 = 89,999.5 → 90,000
    expect(Number.isInteger(sync.offsetMs)).toBe(true);
  });

  it("keeps the lowest-RTT pong of the last 5", () => {
    const sync = createTimeSync();
    const offset = -12_345;
    // Slow and lopsided (every delay on the way down) except one quick, even exchange.
    exchange(sync, { sentAt: T, up: 20, down: 280, offset }); // rtt 300, 130 ms off
    exchange(sync, { sentAt: T + 2000, up: 60, down: 60, offset }); // rtt 120, exact
    exchange(sync, { sentAt: T + 4000, up: 20, down: 230, offset }); // rtt 250
    exchange(sync, { sentAt: T + 6000, up: 20, down: 240, offset }); // rtt 260
    exchange(sync, { sentAt: T + 8000, up: 20, down: 250, offset }); // rtt 270
    expect(sync.offsetMs).toBe(offset);
    // Two more push the slow first one, then the exact one, out of the window: the best left is the rtt-250 one,
    // 105 ms off (the server answered 20 ms after the ping, not the 125 half an RTT assumes).
    exchange(sync, { sentAt: T + 10_000, up: 20, down: 260, offset });
    expect(sync.offsetMs).toBe(offset);
    exchange(sync, { sentAt: T + 12_000, up: 20, down: 270, offset });
    expect(SYNC_WINDOW).toBe(5);
    expect(sync.offsetMs).toBe(offset - 105);
  });

  it("ignores a pong it never asked for, a repeated one, a negative RTT or an unreadable time", () => {
    const sync = createTimeSync();
    expect(sync.pong({ t0: T, serverTime: iso(T) }, T + 100)).toBe(false); // never sent
    const t0 = sync.ping(T);
    expect(sync.pong({ t0, serverTime: "not a time" }, T + 100)).toBe(false);
    expect(sync.pong({ t0, serverTime: iso(T + 50) }, T - 1)).toBe(false); // before it was sent
    expect(sync.offsetMs).toBeNull();
    expect(sync.pong({ t0, serverTime: iso(T + 50) }, T + 100)).toBe(true);
    expect(sync.offsetMs).toBe(0);
    expect(sync.pong({ t0, serverTime: iso(T + 9_999) }, T + 100)).toBe(false); // answered already
    expect(sync.offsetMs).toBe(0);
  });

  it("forgets pings that were never answered after ten more", () => {
    const sync = createTimeSync();
    const first = sync.ping(T);
    for (let i = 1; i <= 10; i++) sync.ping(T + i * 2000);
    expect(sync.pong({ t0: first, serverTime: iso(T + 50) }, T + 100)).toBe(false);
  });
});
