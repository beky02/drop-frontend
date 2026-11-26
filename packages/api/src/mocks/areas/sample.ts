// The design's sample story, which several areas' sample data share (design-spec §4, §5, §8; PRD §5, §9): the stable
// ids, the user's own number, time units, the default ladder and the live drop's timeline, built from an injected
// `now`, so every countdown is relative to the test's clock. Money is integer santim. Amounts the design shows:
// balance ETB 85, entry ETB 10, the default ladder ETB 2–40 (= contracts/golden/fee_ladder_cases.csv), max spend
// ETB 168, limits ETB 300 / 2,000.

/**
 * Stable ids, so tests and screens can link to a drop (`/drop/live?id=${FIXTURE_IDS.galaxy}`). The shared story's ids
 * only: a task that adds its own sample drop or record keeps its id in its own area's fixtures.ts and exports it
 * from there (tests import it from that file), so two lanes never append to this table.
 */
export const FIXTURE_IDS = {
  user: "a0000000-0000-4000-8000-000000000042",
  /** Galaxy A17, live (C-states). */
  galaxy: "d0000000-0000-4000-8000-0000000a1700",
  /** LG 55" TV, upcoming (A3, A4). */
  lgTv: "d0000000-0000-4000-8000-000000055000",
  /** D1: an earlier Galaxy A17 drop that Selam_42 won. */
  won: "d0000000-0000-4000-8000-0000000000d1",
  /** D2: an earlier LG 55" TV drop that Abel_77 won. */
  lost: "d0000000-0000-4000-8000-0000000000d2",
  /** D3: cancelled. */
  cancelled: "d0000000-0000-4000-8000-0000000000d3",
  /** D4: closed with no winner. */
  noWinner: "d0000000-0000-4000-8000-0000000000d4",
} as const;

/** The user's own number, from telebirr KYC (F02's bridge mock signs in as it). Shown only to the user (E1/E2). */
export const OWN_PHONE = "+251912345142";

export const SEC = 1000;
export const MIN = 60 * SEC;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

export const ETB = (birr: number) => birr * 100;
export const LADDER = [2, 3, 5, 8, 10, 15, 20, 25, 30, 40].map(ETB);
export const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** The live feed: the last 12 accepted bids in the live drop, one every 6 s, Meron_19 last. */
export const LIVE_FEED = [
  "Abel_77",
  "Hana_08",
  "Dawit_31",
  "Meron_19",
  "Abel_77",
  "Hana_08",
  "Meron_19",
  "Dawit_31",
  "Selam_42",
  "Abel_77",
  "Hana_08",
  "Meron_19",
] as const;

/** The clock and the live drop's timeline, as offsets in ms from `now`. */
export function createSample(nowDate: Date) {
  const now = nowDate.getTime();
  const at = (offsetMs: number) => new Date(now + offsetMs).toISOString();
  // The live drop: started 40 min ago (phase 3, Hot · 1:00), Meron_19's bid 13 s ago left 0:47 (C5).
  const galaxyStart = -40 * MIN;
  const lastBidAt = -13 * SEC;
  /** When the live feed's bid `i` was accepted. */
  const bidTime = (i: number) => lastBidAt - (LIVE_FEED.length - 1 - i) * 6 * SEC;
  return {
    at,
    galaxyStart,
    lastBidAt,
    bidTime,
    /** Selam_42's bid in the live feed (her #4). */
    myLastBidAt: bidTime(LIVE_FEED.indexOf("Selam_42")),
  };
}

export type Sample = ReturnType<typeof createSample>;
