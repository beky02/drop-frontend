import type { HttpHandler } from "msw";
import { normalizeDropCode } from "../../../queries/drops";
import { PRODUCT_CATEGORIES, type WinnersChip, type WinnersPage } from "../../../queries/winners";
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

/** A winner as the list shows it, with the result's status (the stats row counts AWARDED and FULFILLED only). */
type Listed = { row: S["Winner"]; status: S["DropStatus"] };

/**
 * Every winner the list shows, newest `closedAt` first, ties by `dropId` descending: every result with a winner, its
 * product from the drop, the winner's numbers and phone mask from the result (`winnerPhoneMask` only if they opted in),
 * the delivery photo only while consented and never for a forfeited win. Before `q` and the chip.
 */
function listed(db: MockDb): Listed[] {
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
      return [{ row, status: result.status }];
    });
}

/** A row's chip (0.13.46): a business kit is under Kits only, whatever its category; a product under its category. */
const chipOfRow = (row: S["Winner"]): WinnersChip => (row.kind === "KIT" ? "kit" : row.category);

/**
 * The winners `GET /winners` answers (F31a; review C5): `q` (trimmed) matches any part of the product's name, or the
 * drop's code exactly, never a phone (the contract); `chip` (0.13.46) narrows to one category's products or to the kits.
 */
export function winners(db: MockDb, q?: string, chip: WinnersChip | null = null): S["Winner"][] {
  const needle = q?.trim().toLowerCase();
  // A typed code as `GET /drops/by-code/{code}` reads it: `dr-7k2q9`, `DR7K2Q9` and `7K2Q9` are `DR-7K2Q9`, with O
  // read as 0 and I, L as 1 (F12d C1).
  const code = needle ? normalizeDropCode(needle) : null;
  return listed(db)
    .map(({ row }) => row)
    .filter((row) => chip === null || chipOfRow(row) === chip)
    .filter(
      (row) => !needle || row.productName.toLowerCase().includes(needle) || row.code === code,
    );
}

/** The server's threshold for the stats row (0.13.46: null below 10 AWARDED or FULFILLED winners). */
export const STATS_FROM = 10;

/**
 * The first page's `stats` (0.13.46): over every winner the list shows, whatever `q` or the chip, AWARDED and FULFILLED
 * only (a forfeited prize reached nobody); the total leaves out a null `referencePriceSantim`; the mean spend is rounded
 * half up to the santim. Null below {@link STATS_FROM}.
 */
export function winnersStats(db: MockDb): WinnersPage["stats"] {
  const counted = listed(db)
    .filter(({ status }) => status === "AWARDED" || status === "FULFILLED")
    .map(({ row }) => row);
  if (counted.length < STATS_FROM) return null;
  const spent = counted.reduce((total, row) => total + row.winnerSpentSantim, 0);
  // Integer maths, half up: the quotient, plus one when the remainder is at least half (review M3).
  const left = spent % counted.length;
  return {
    prizesWon: counted.length,
    totalPrizeValueSantim: counted.reduce(
      (total, row) => total + (row.referencePriceSantim ?? 0),
      0,
    ),
    averageSpentSantim: (spent - left) / counted.length + (2 * left >= counted.length ? 1 : 0),
  };
}

/**
 * The first page's `filters` (0.13.46): each chip's count over every winner the list shows (forfeited ones too),
 * whatever `q` or the chip; most first, ties in `ProductCategory`'s order then the kits; none with no winner.
 */
export function winnersFilters(db: MockDb): NonNullable<WinnersPage["filters"]> {
  const counts = new Map<WinnersChip, number>();
  for (const { row } of listed(db)) {
    const chip = chipOfRow(row);
    counts.set(chip, (counts.get(chip) ?? 0) + 1);
  }
  const order: WinnersChip[] = [...PRODUCT_CATEGORIES, "kit"];
  return [...counts]
    .sort(([a, x], [b, y]) => y - x || order.indexOf(a) - order.indexOf(b))
    .map(([chip, count]) => (chip === "kit" ? { kind: chip, count } : { category: chip, count }));
}

/** Rows per page (the contract: pages of 20). */
export const WINNERS_PAGE = 20;

/** The mock's cursor: its chip and the next row's index (`all-20`, `PHONE-20`, `kit-20`; the server's is opaque). */
const CURSOR = /^(all|kit|[A-Z]+)-(\d{1,6})$/;

const invalid = (name: "q" | "cursor" | "category" | "kind", msg: string) =>
  problemResponse(422, "VALIDATION", {
    errors: [{ loc: ["query", name], msg, type: "value_error" }],
  });

export function createHandlers({ ctx, http, db }: HandlerKit) {
  return {
    "GET /winners": http.get("/winners", (info) =>
      serve(ctx, "GET /winners", info, () => {
        const query = new URL(info.request.url).searchParams;
        // 1 to 60 characters once trimmed, no control character (the contract's 422).
        const q = query.get("q")?.trim() ?? undefined;
        const raw = query.get("q") ?? "";
        if (q !== undefined && (q.length < 1 || Array.from(q).length > 60 || /\p{Cc}/u.test(raw))) {
          return invalid("q", "q is 1 to 60 characters");
        }
        // One chip at a time (0.13.46): a known category, or kind=kit (`product` is a /drops value, not a chip); both
        // together are refused as `kind`.
        const category = query.get("category");
        const kind = query.get("kind");
        if (category !== null && kind !== null) return invalid("kind", "not with category");
        if (kind !== null && kind !== "kit") return invalid("kind", "kind is kit");
        if (category !== null && !(PRODUCT_CATEGORIES as readonly string[]).includes(category)) {
          return invalid("category", "not a category");
        }
        const chip = (kind ?? category) as WinnersChip | null;
        // A cursor belongs to its chip: another chip's, or none's, is 422 (0.13.46).
        const cursor = query.get("cursor");
        const parsed = cursor === null ? null : CURSOR.exec(cursor);
        if (cursor !== null && (parsed === null || parsed[1] !== (chip ?? "all"))) {
          return invalid("cursor", "not a cursor of this filter");
        }
        const all = winners(db(), q, chip);
        const from = parsed === null ? 0 : Number(parsed[2]);
        const to = from + WINNERS_PAGE;
        const first = cursor === null;
        return info.response(200).json({
          items: all.slice(from, to),
          nextCursor: to < all.length ? `${chip ?? "all"}-${to}` : null,
          // 0.13.46 (B37): on the first page only, over the whole history (not `q`, not the chip); null on later pages.
          stats: first ? winnersStats(db()) : null,
          filters: first ? winnersFilters(db()) : null,
        });
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
