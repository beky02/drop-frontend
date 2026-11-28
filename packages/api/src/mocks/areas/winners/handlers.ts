import type { HttpHandler } from "msw";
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
 * The winners, newest `closedAt` first: every result with a winner, its product from the drop, the winner's numbers
 * and phone mask from the result (`winnerPhoneMask` only if they opted in). `q` matches the product's name or the
 * drop's code, never a phone (the contract). Paged by `GET /winners` (F31a).
 */
export function winners(db: MockDb, q?: string): S["Winner"][] {
  const needle = q?.trim().toLowerCase();
  return Object.values(db.results)
    .filter((result) => WON.includes(result.status) && result.winnerHandle && result.closedAt)
    .sort((a, b) => Date.parse(b.closedAt!) - Date.parse(a.closedAt!))
    .flatMap((result) => {
      const drop = db.drops[result.dropId];
      const numbers = drop ? winnerNumbers(db, drop.id, result.winnerHandle!) : null;
      if (!drop || !numbers) return [];
      const code = drop.code; // 0.13.7: every drop has its code
      const row: S["Winner"] = {
        dropId: drop.id,
        code,
        productName: drop.product.name,
        image: drop.product.image,
        imageSmall: drop.product.imageSmall ?? null,
        imageMedium: drop.product.imageMedium ?? null,
        referencePriceSantim: drop.product.referencePriceSantim,
        category: drop.product.category,
        winnerHandle: result.winnerHandle!,
        winnerPhoneMask: winnerMaskNow(db, result),
        winnerBidsUsed: numbers.bidsUsed,
        winnerSpentSantim: numbers.spentSantim,
        closedAt: result.closedAt!,
        deliveryPhotoUrl: null,
      };
      return needle &&
        !row.productName.toLowerCase().includes(needle) &&
        !code.toLowerCase().includes(needle)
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
        const q = query.get("q") ?? undefined;
        if (q !== undefined && (q.length < 1 || q.length > 60)) {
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
        });
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
