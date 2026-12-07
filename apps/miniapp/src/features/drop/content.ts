// The prize content of contract 0.13.45 (B36, request 027), as the drop page reads it (F90b). Staging answers 0.13.44
// until the owner's redeploy, and TypeScript can't see a member the server leaves out, so every new member is read as
// possibly absent here, in one place: a 0.13.44 answer then draws the page as F90 did. The texts are the admin's, shown
// as text by the page (never HTML, Markdown or a link); pictures only over https, as every photo on the page.
import type { Schemas } from "@drop/api";

type Product = Schemas["Product"];

/** A 0.13.44 answer lacks these: each may be absent (or null) until staging answers 0.13.45. */
type Maybe<T> = { [K in keyof T]?: T[K] | null };

/** An https picture, else none (contract: an https host; the page never shows another scheme). */
export const https = (url: string | null | undefined) => (url?.startsWith("https://") ? url : null);
const text = (value: string | null | undefined) => (value?.trim() ? value : null);

export interface PrizeContent {
  /** "About the prize", kept as sent (its `\n` line breaks included), or null. */
  description: string | null;
  keyFacts: Schemas["KeyFact"][];
  /** PRODUCT only (the page shows none on a kit). */
  highlights: Schemas["Highlight"][];
  /** KIT only (the page shows none on a product). */
  businessIdeas: string[];
  /** Every photo at 160 px, in `images`' order, or empty. */
  imagesSmall: string[];
}

export function prizeContent(product: Product): PrizeContent {
  const given = product as Maybe<
    Pick<Product, "description" | "keyFacts" | "highlights" | "businessIdeas" | "imagesSmall">
  >;
  return {
    description: text(given.description),
    keyFacts: given.keyFacts ?? [],
    highlights: given.highlights ?? [],
    businessIdeas: given.businessIdeas ?? [],
    imagesSmall: given.imagesSmall ?? [],
  };
}

/** A kit row's second line, its value (the row's total: 2 × PS5 = ETB 136,000, never × qty) and its picture. */
export function kitRow(item: Schemas["KitItem"]): {
  note: string | null;
  valueSantim: number | null;
  imageSmall: string | null;
} {
  return {
    note: text(item.note),
    valueSantim: typeof item.valueSantim === "number" ? item.valueSantim : null,
    imageSmall: https(item.imageSmall),
  };
}

export type Display = Schemas["Config"]["display"];

/** Until `/config` answers: launch mode on with the contract's 50 (Home's `UNTIL_CONFIG` rule, F83 plan D4). */
export const DISPLAY_UNTIL_CONFIG: Display = { launchMode: true, minPlayersToShow: 50 };

/**
 * How many joined in the last hour, for the when card of an upcoming drop (the board's `notLive` line; a running drop's
 * card has the lobby's clock), or null when it shows none: at 0, and while launch mode is on and the drop has fewer
 * players than `minPlayersToShow` (the contract's rule: the drop's size decides, not this number).
 */
export function joinedLastHour(
  drop: Pick<Schemas["DropDetail"], "status"> &
    Maybe<Pick<Schemas["DropDetail"], "joinedLastHour">>,
  registeredCount: number,
  display: Display,
): number | null {
  if (drop.status !== "SCHEDULED" && drop.status !== "DRAFT") return null;
  const joined = drop.joinedLastHour ?? 0;
  if (joined <= 0) return null;
  if (display.launchMode && registeredCount < display.minPlayersToShow) return null;
  return joined;
}
