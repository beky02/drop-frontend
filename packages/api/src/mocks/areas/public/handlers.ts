import type { HttpHandler } from "msw";
import { problemResponse, serve } from "../../respond";
import { unknownDrop, type HandlerKit } from "../kit";
import { HOUR } from "../sample";
import type { OPERATIONS } from "./operations";

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The date in Addis Ababa (UTC+3, no daylight saving) of an instant. */
const addisDate = (iso: string) => new Date(Date.parse(iso) + 3 * HOUR).toISOString().slice(0, 10);

export function createHandlers({ ctx, http, db, now }: HandlerKit) {
  return {
    // Hashes are placeholders (`mock`), not a chain anyone can verify.
    "GET /public/drops/{dropId}/log.csv": http.get("/public/drops/{dropId}/log.csv", (info) =>
      serve(ctx, "GET /public/drops/{dropId}/log.csv", info, () => {
        const { dropId } = info.params;
        const drop = db().drops[dropId];
        if (!drop) return unknownDrop();
        // 0.13.17: no log until the drop ends (a running drop's log is its players'); POSTPONED or cancelled before its
        // start keeps the header-only answer.
        if (drop.status === "SCHEDULED" || drop.status === "LIVE" || drop.status === "PAUSED") {
          return problemResponse(409, "INVALID_STATE");
        }
        // 0.12.0's columns; the genesis row stands for the bids before the mock's feed.
        const bids = db().bids[dropId] ?? [];
        const rows = bids.map(
          (bid) =>
            `${bid.seq},${bid.handle},${bid.bidNumber},${bid.acceptedAt},${bid.prevHash},${bid.hash}`,
        );
        // A drop that ended without bids has only its genesis, which is then its final hash (D4).
        const genesisHash = bids[0]?.prevHash ?? db().results[dropId]?.finalHash;
        const genesis = genesisHash ? [`0,,,,,${genesisHash}`] : [];
        const csv = ["seq,handle,bid_number,accepted_at,prev_hash,hash", ...genesis, ...rows];
        return info.response(200).text(csv.join("\r\n") + "\r\n", {
          headers: { "Content-Type": "text/csv; charset=utf-8" },
        });
      }),
    ),

    "GET /public/hash/daily/{date}": http.get("/public/hash/daily/{date}", (info) =>
      serve(ctx, "GET /public/hash/daily/{date}", info, async () => {
        const { date } = info.params;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return problemResponse(422, "VALIDATION");
        // A day is published once it is over in Addis (the server waits until 00:05; the mock doesn't).
        if (date >= addisDate(now().toISOString())) return problemResponse(404, "NOT_FOUND");
        // 0.13.9: a drop is in the day of its `endedAt` (the close, or the cancel after its start; null for POSTPONED
        // and a drop cancelled before its start: no chain, no day).
        const drops = Object.values(db().results)
          .flatMap((result) =>
            result.finalHash &&
            result.endedAt &&
            result.status !== "POSTPONED" &&
            addisDate(result.endedAt) === date
              ? [
                  {
                    dropId: result.dropId,
                    finalHash: result.finalHash,
                    status: result.status,
                    endedAt: result.endedAt,
                  },
                ]
              : [],
          )
          .sort((a, b) => (a.finalHash < b.finalHash ? -1 : a.finalHash > b.finalHash ? 1 : 0));
        // The contract's rule, so the mock's root is the real one for its (placeholder) final hashes.
        const rootHash = await sha256Hex(drops.map((drop) => drop.finalHash).join("|"));
        return info.response(200).json({ date, rootHash, publishedAt: now().toISOString(), drops });
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
