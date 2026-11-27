import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { serve } from "../../respond";
import type { MockDb } from "../../store";
import { dropCode } from "../drops/handlers";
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
 * drop's code, never a phone (the contract). One page: F31 adds paging.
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
      // The drop's own code (B19, F25's fixtures), else the mock's derived one.
      const code = drop.code ?? dropCode(drop.id);
      const row: S["Winner"] = {
        dropId: drop.id,
        code,
        productName: drop.product.name,
        image: drop.product.image,
        imageSmall: drop.product.imageSmall ?? null,
        imageMedium: drop.product.imageMedium ?? null,
        referencePriceSantim: drop.product.referencePriceSantim ?? null,
        category: drop.product.category ?? "OTHER",
        winnerHandle: result.winnerHandle!,
        winnerPhoneMask: result.winnerPhoneMask ?? null,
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

export function createHandlers({ ctx, http, db }: HandlerKit) {
  return {
    "GET /winners": http.get("/winners", (info) =>
      serve(ctx, "GET /winners", info, () =>
        info.response(200).json({
          items: winners(db(), new URL(info.request.url).searchParams.get("q") ?? undefined),
          nextCursor: null,
        }),
      ),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
