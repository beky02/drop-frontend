// The sample bid logs (the live drop's last 12 bids, the ended drops' whole logs) and who leads each drop.
import type { components } from "../../../schema";
import { publicBid } from "../../chain";
import { DAY, FIXTURE_IDS, LIVE_FEED, MIN, SEC, type Sample } from "../sample";

type S = components["schemas"];

/** The other bidders of the ended drops' logs: 48 handles, so 412 bids give each at most 9 (the cap is 10). */
const POOL = [
  "Abebe",
  "Almaz",
  "Bekele",
  "Chaltu",
  "Dawit",
  "Eden",
  "Fikru",
  "Genet",
  "Hana",
  "Kebede",
  "Lidya",
  "Meron",
].flatMap((name) => [11, 23, 56, 88].map((n) => `${name}_${n}`));

// Masks only for those who opted in.
const masks: Record<string, string | null> = {
  Meron_19: "+251 9•• ••• •19",
  Abel_77: null,
  Hana_08: "+251 9•• ••• •08",
  Dawit_31: null,
  Selam_42: null,
  // Two of the ended drops' bidders opted in too (F10b's bid log shows a mask and "number hidden").
  Almaz_23: "+251 9•• ••• •23",
  Kebede_88: "+251 9•• ••• •88",
};

export function createFixtures({ at, bidTime }: Sample) {
  const leaders: Record<string, string | null> = {
    [FIXTURE_IDS.galaxy]: "Meron_19",
    [FIXTURE_IDS.won]: "Selam_42",
    [FIXTURE_IDS.lost]: "Abel_77",
  };

  /**
   * An ended drop's log: `total` bids from a minute after the start to `lastMs`, evenly spaced, by a pool of other
   * bidders (at most 9 bids each), Selam_42's at the rows nearest her `own` times and the winner's last.
   */
  const endedLog = ({
    startMs,
    lastMs,
    total,
    own,
    winner,
  }: {
    startMs: number;
    lastMs: number;
    total: number;
    own: number[];
    winner: string | null;
  }) => {
    const firstMs = startMs + MIN;
    const step = Math.floor((lastMs - firstMs) / (total - 1));
    const timeOf = (i: number) => (i === total - 1 ? lastMs : firstMs + i * step);
    const fixed = new Map<number, string>(
      own.map((ms) => [
        Math.min(total - 2, Math.max(0, Math.round((ms - firstMs) / step))),
        "Selam_42",
      ]),
    );
    if (winner) fixed.set(total - 1, winner);
    let n = 0;
    return Array.from({ length: total }).reduce<S["PublicBid"][]>((rows, _, i) => {
      const handle = fixed.get(i) ?? POOL[n++ % POOL.length]!;
      rows.push(
        publicBid(rows, {
          seq: i + 1,
          handle,
          phoneMask: masks[handle] ?? null,
          acceptedAt: at(timeOf(i)),
        }),
      );
      return rows;
    }, []);
  };
  const bids: Record<string, S["PublicBid"][]> = {
    // The ended drops' whole logs (F10b D10): as many rows as their `totalBids`, Selam_42's bids as in the ledger,
    // the winner's last.
    [FIXTURE_IDS.won]: endedLog({
      startMs: -3 * DAY,
      lastMs: -3 * DAY + 51 * MIN + 30 * SEC,
      total: 287,
      own: [-3 * DAY + 20 * MIN],
      winner: "Selam_42",
    }),
    [FIXTURE_IDS.lost]: endedLog({
      startMs: -2 * DAY,
      lastMs: -2 * DAY + 70 * MIN,
      total: 412,
      own: [-2 * DAY + 9 * MIN],
      winner: "Abel_77",
    }),
    [FIXTURE_IDS.cancelled]: endedLog({
      startMs: -1 * DAY,
      lastMs: -1 * DAY + 19 * MIN,
      total: 41,
      own: [],
      winner: null,
    }),
    [FIXTURE_IDS.galaxy]: LIVE_FEED.reduce<S["PublicBid"][]>((rows, handle, i) => {
      // Selam_42's bid here is her #4 (her first three were before seq 301).
      const known = handle === "Selam_42" ? { bidNumber: 4 } : {};
      rows.push(
        publicBid(rows, {
          seq: 301 + i,
          handle,
          phoneMask: masks[handle] ?? null,
          acceptedAt: at(bidTime(i)),
          ...known,
        }),
      );
      return rows;
    }, []),
  };

  return { leaders, bids };
}
