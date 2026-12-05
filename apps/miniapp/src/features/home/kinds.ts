// Business kits and products on Home (F83 plan D1; contract 0.13.41): one list read per status for both, split on the
// client by `product.kind`, so Home reads no more than before and shares its lists with Drops, My drops, Me and Wallet.
// A kit (`KIT`) goes to "Start a business" and the hero's kit slide; anything else to the product lists. A 0.13.40
// server sends no `kind` (and ignores the `kind` filter): that reads as a product, never a kit (the changelog's
// "server first" rule).
import type { Schemas } from "@drop/api";

type Drop = Schemas["DropSummary"];

/** A business kit (`product.kind` KIT). */
export function isKit(drop: Drop): boolean {
  return drop.product.kind === "KIT";
}

/** The page with only its kits. */
export function onlyKits<T extends { items: Drop[] }>(page: T): T {
  return { ...page, items: page.items.filter(isKit) };
}

/** The page with only its products (a missing `kind` included). */
export function onlyProducts<T extends { items: Drop[] }>(page: T): T {
  return { ...page, items: page.items.filter((drop) => !isKit(drop)) };
}

/** A kit's items as the contract gives them (`[]` from a 0.13.40 server's missing field). */
export function kitItems(drop: Drop): Schemas["KitItem"][] {
  return drop.product.items ?? [];
}
