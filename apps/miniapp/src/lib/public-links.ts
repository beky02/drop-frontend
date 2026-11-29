// Kept for F34 (per-drop verification: the CSV, terms and day links), unused since F31a removed V1's per-drop log
// (review Q9).
import { isDropId } from "./drop-id";

/** An Africa/Addis_Ababa calendar day as the contract's `date` path parameter. */
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export interface PublicLinks {
  /** `GET /public/drops/{dropId}/log.csv`: the drop's whole bid log with its hash chain. */
  logCsv(dropId: string): string;
  /** `GET /drops/{dropId}` without a session: the terms the verifier takes as `--terms drop.json`. */
  dropTerms(dropId: string): string;
  /** `GET /public/hash/daily/{date}`: the day's root, the verifier's `root.json`. */
  dailyRoot(date: string): string;
}

/**
 * The fairness page's links (F10b plan D5): the API's configured base (the one the API client uses) and the
 * contract's paths, filled with values from API answers that are checked first, a drop id as a UUID and a day as
 * `YYYY-MM-DD`. Nothing else can reach an href: anything else throws, so no link is built from it.
 */
export function publicLinks(baseUrl: string): PublicLinks {
  if (!/^https?:\/\/[^/]/i.test(baseUrl))
    throw new RangeError("The API base must be an http(s) URL.");
  const base = baseUrl.replace(/\/+$/, "");
  const drop = (dropId: string) => {
    if (!isDropId(dropId)) throw new RangeError("Not a drop id.");
    return encodeURIComponent(dropId);
  };
  return {
    logCsv: (dropId) => `${base}/public/drops/${drop(dropId)}/log.csv`,
    dropTerms: (dropId) => `${base}/drops/${drop(dropId)}`,
    dailyRoot: (date) => {
      if (!DAY.test(date)) throw new RangeError("Not a YYYY-MM-DD day.");
      return `${base}/public/hash/daily/${date}`;
    },
  };
}
