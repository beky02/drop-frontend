import type { HttpHandler } from "msw";
import { normalizeDropCode } from "../../../queries/drops";
import type { components } from "../../../schema";
import { problemResponse, serve } from "../../respond";
import type { MockDb } from "../../store";
import { winnerMaskNow } from "../drops/store";
import type { HandlerKit } from "../kit";
import type { OPERATIONS } from "./operations";

type S = components["schemas"];

/** The statuses `GET /winners` lists (the contract: an awarded drop, delivered or forfeited later). */
const WON: readonly S["DropStatus"][] = ["AWARDED", "FULFILLED", "FORFEITED"];

/**
 * The winner's bids and spend: the result's own (`winnerBidsUsed`, `winnerSpentSantim`, B19), else — a drop the mock
 * closed itself (the demo) — counted from the drop's public log and priced on its ladder. Null when neither has them:
 * the row is left out, never made up (review C1).
 */
function winnerNumbers(db: MockDb, dropId: string, handle: string) {
  const result = db.results[dropId]!;
  if (typeof result.winnerBidsUsed === "number" && typeof result.winnerSpentSantim === "number") {
    return { bidsUsed: result.winnerBidsUsed, spentSantim: result.winnerSpentSantim };
  }
  const drop = db.drops[dropId]!;
  const bidsUsed = (db.bids[dropId] ?? []).filter((bid) => bid.handle === handle).length;
  if (bidsUsed === 0) return null;
  const ladder = drop.ladderSantim.slice(0, bidsUsed).reduce((total, fee) => total + fee, 0);
  return { bidsUsed, spentSantim: drop.entryFeeSantim + ladder };
}

/**
 * The winners, newest `closedAt` first, ties by `dropId` descending: every result with a winner, its product from the
 * drop, the winner's numbers and phone mask from the result (`winnerPhoneMask` only if they opted in), the delivery
 * photo only while consented and never for a forfeited win. `q` (trimmed) matches any part of the product's name, or
 * the drop's code exactly; never a phone (the contract). Paged by `GET /winners` (F31a; review C5).
 */
export function winners(db: MockDb, q?: string): S["Winner"][] {
  const needle = q?.trim().toLowerCase();
  // A typed code as `GET /drops/by-code/{code}` reads it: `dr-7k2q9`, `DR7K2Q9` and `7K2Q9` are `DR-7K2Q9`, with O
  // read as 0 and I, L as 1 (F12d C1).
  const code = needle ? normalizeDropCode(needle) : null;
  return Object.values(db.results)
    .filter((result) => WON.includes(result.status) && result.winnerHandle && result.closedAt)
    .sort(
      (a, b) =>
        Date.parse(b.closedAt!) - Date.parse(a.closedAt!) ||
        (a.dropId < b.dropId ? 1 : a.dropId > b.dropId ? -1 : 0),
    )
    .flatMap((result) => {
      const drop = db.drops[result.dropId];
      const numbers = drop ? winnerNumbers(db, drop.id, result.winnerHandle!) : null;
      if (!drop || !numbers) return [];
      const row: S["Winner"] = {
        dropId: drop.id,
        code: drop.code, // 0.13.7: every drop has its code
        productName: drop.product.name,
        image: drop.product.image,
        imageSmall: drop.product.imageSmall ?? null,
        imageMedium: drop.product.imageMedium ?? null,
        referencePriceSantim: drop.product.referencePriceSantim,
        category: drop.product.category,
        // 0.13.41 (B33): a kit's win says so; the receipt's player count and the winner's paid entry.
        kind: drop.product.kind,
        registeredCount: drop.registeredCount,
        entryFeeSantim: drop.entryFeeSantim,
        winnerHandle: result.winnerHandle!,
        winnerPhoneMask: winnerMaskNow(db, result),
        winnerBidsUsed: numbers.bidsUsed,
        winnerSpentSantim: numbers.spentSantim,
        closedAt: result.closedAt!,
        deliveryPhotoUrl:
          result.status === "FORFEITED" ? null : (db.deliveryPhotos[drop.id] ?? null),
        // 0.13.30 (B23c, request 022's B): DELIVERED once the prize was handed over (the drop FULFILLED), else null.
        deliveryStatus: result.status === "FULFILLED" ? "DELIVERED" : null,
      };
      return needle && !row.productName.toLowerCase().includes(needle) && row.code !== code
        ? []
        : [row];
    });
}

/** Rows per page (the contract: pages of 20). */
export const WINNERS_PAGE = 20;

export function createHandlers({ ctx, http, db }: HandlerKit) {
  return {
    "GET /winners": http.get("/winners", (info) =>
      serve(ctx, "GET /winners", info, () => {
        const query = new URL(info.request.url).searchParams;
        // 1 to 60 characters once trimmed, no control character (the contract's 422).
        const q = query.get("q")?.trim() ?? undefined;
        const raw = query.get("q") ?? "";
        if (q !== undefined && (q.length < 1 || Array.from(q).length > 60 || /\p{Cc}/u.test(raw))) {
          return problemResponse(422, "VALIDATION", {
            errors: [{ loc: ["query", "q"], msg: "q is 1 to 60 characters", type: "value_error" }],
          });
        }
        // The mock's cursor is the next row's index (the server's is opaque: pass it back as given, with the same q).
        const cursor = query.get("cursor");
        if (cursor !== null && !/^\d{1,6}$/.test(cursor)) {
          return problemResponse(422, "VALIDATION", {
            errors: [{ loc: ["query", "cursor"], msg: "not a cursor", type: "value_error" }],
          });
        }
        const all = winners(db(), q);
        const from = cursor === null ? 0 : Number(cursor);
        const to = from + WINNERS_PAGE;
        return info.response(200).json({
          items: all.slice(from, to),
          nextCursor: to < all.length ? String(to) : null,
          // 0.13.46 (B37): required members; F100b fills them on the first page.
          stats: null,
          filters: null,
        });
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
