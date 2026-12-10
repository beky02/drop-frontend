// The desktop Winners' chips (F100b; contract 0.13.46, B37): the URL's `?type=` ↔ the chip `GET /winners` takes
// (`category=` or `kind=kit`), and the row the page draws from the first page's `filters`. Pure rules, no React.
import { PRODUCT_CATEGORIES, chipOf, type WinnersChip, type WinnersFilter } from "@drop/api";

/** The chips' copy keys in `winners` (app copy, both languages: the board's for All, Phones, TVs, Home and Kits). */
export const CHIP_KEY = {
  all: "desk.chip.all",
  kit: "desk.chip.kit",
  PHONE: "desk.chip.phone",
  TV: "desk.chip.tv",
  APPLIANCE: "desk.chip.appliance",
  AIRTIME: "desk.chip.airtime",
  OTHER: "desk.chip.other",
  GAMING: "desk.chip.gaming",
  BARBER: "desk.chip.barber",
  CAFE: "desk.chip.cafe",
  JUICE: "desk.chip.juice",
  TAILORING: "desk.chip.tailoring",
} as const satisfies Record<WinnersChip | "all", string>;

/** A chip the app knows (a category added in a later patch is left out until the next sync: plan D6). */
const known = (chip: string): chip is WinnersChip =>
  chip === "kit" || (PRODUCT_CATEGORIES as readonly string[]).includes(chip);

/** The chip `?type=` names (`phone`, `tv`, `kit`…, the board's `?type=phone`); anything else is All (null). */
export function chipFromParam(param: string | null): WinnersChip | null {
  if (param === null || param !== param.toLowerCase()) return null;
  const chip = param === "kit" ? param : param.toUpperCase();
  return known(chip) ? chip : null;
}

/** The `?type=` to write: none for All. */
export const paramOf = (chip: WinnersChip | null): string | null =>
  chip === null ? null : chip.toLowerCase();

/** A chip as drawn: All (null) or a chip, with the server's count when `filters` lists it. */
export type ChipCell = { chip: WinnersChip | null; count?: number };

/**
 * The row: All first (no count: the server sends none, and a sum would be ours), then the server's entries in its order
 * (most first) with their counts, leaving out an entry with neither member or an unknown category; the URL's chip at
 * the end when `filters` doesn't list it yet (the changelog: up to 10 s behind). Null, no row: when `filters` is absent
 * (a server before 0.13.46, which ignores the chip too, so a chip shown would lie; review S2); when it is null (a count
 * that didn't finish) unless the URL names a chip, kept so the filter in force can be undone (plan D5); or when the
 * row would hold All alone.
 */
export function chipRow(
  filters: readonly WinnersFilter[] | null | undefined,
  chosen: WinnersChip | null,
): ChipCell[] | null {
  if (filters === undefined || (filters === null && chosen === null)) return null;
  const listed = (filters ?? []).flatMap((filter): ChipCell[] => {
    const chip = chipOf(filter);
    return chip !== null && known(chip) ? [{ chip, count: filter.count }] : [];
  });
  if (chosen !== null && !listed.some((cell) => cell.chip === chosen))
    listed.push({ chip: chosen });
  return listed.length === 0 ? null : [{ chip: null }, ...listed];
}
