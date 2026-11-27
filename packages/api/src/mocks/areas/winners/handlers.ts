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
 * The winners, newest `closedAt` first: every result with a winner, its product from the drop, the extras from
 * `winnerExtras` (fixtures.ts). `q` matches the product's name or the drop's code, never a phone (the contract). One
 * page: F31 adds paging.
 */
export function winners(db: MockDb, q?: string): S["Winner"][] {
  const needle = q?.trim().toLowerCase();
  return Object.values(db.results)
    .filter((result) => WON.includes(result.status) && result.winnerHandle && result.closedAt)
    .sort((a, b) => Date.parse(b.closedAt!) - Date.parse(a.closedAt!))
    .flatMap((result) => {
      const drop = db.drops[result.dropId];
      if (!drop) return [];
      const extra = db.winnerExtras[result.dropId];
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
        winnerPhoneMask: extra?.phoneMask ?? null,
        winnerBidsUsed: extra?.bidsUsed ?? 1,
        winnerSpentSantim: extra?.spentSantim ?? drop.entryFeeSantim,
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
