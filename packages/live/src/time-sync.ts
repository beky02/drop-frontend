// Time sync from ping/pong (TDD §6.3): offset = serverTime − (t0 + rtt/2) from the lowest-RTT pong of the last 5,
// rounded to whole ms (core-ts throws on `.5`). The countdown is `deadline − (clientNow + offset)`.

/** How many answered pings the estimate looks at (TDD §6.3). */
export const SYNC_WINDOW = 5;
/** Unanswered pings remembered; an older one's pong is ignored (a socket that stopped answering is replaced). */
const MAX_OUTSTANDING = 10;

export interface TimeSync {
  /** Remember a ping sent at the client's `clientNowMs` (its `Date.now()`); returns the `t0` to send. */
  ping(clientNowMs: number): number;
  /** Use a pong received at `clientNowMs`; false (and ignored) if it answers no ping we sent or can't be read. */
  pong(message: { t0: number; serverTime: string }, clientNowMs: number): boolean;
  /** `serverTime − clientTime` in whole ms; `null` until a ping is answered. */
  readonly offsetMs: number | null;
}

interface Sample {
  rttMs: number;
  offsetMs: number;
}

export function createTimeSync(): TimeSync {
  const outstanding: number[] = [];
  const samples: Sample[] = [];
  let offsetMs: number | null = null;

  return {
    ping(clientNowMs) {
      outstanding.push(clientNowMs);
      if (outstanding.length > MAX_OUTSTANDING) outstanding.shift();
      return clientNowMs;
    },
    pong({ t0, serverTime }, clientNowMs) {
      const index = outstanding.indexOf(t0);
      const serverMs = Date.parse(serverTime);
      const rttMs = clientNowMs - t0;
      if (index === -1 || Number.isNaN(serverMs) || rttMs < 0) return false;
      outstanding.splice(index, 1); // each ping is answered once: a repeated pong is ignored
      samples.push({ rttMs, offsetMs: serverMs - (t0 + rttMs / 2) });
      if (samples.length > SYNC_WINDOW) samples.shift();
      // The lowest RTT has the least room for an asymmetric delay; on a tie the newer sample wins.
      const best = samples.reduce((a, b) => (b.rttMs <= a.rttMs ? b : a));
      offsetMs = Math.round(best.offsetMs);
      return true;
    },
    get offsetMs() {
      return offsetMs;
    },
  };
}
