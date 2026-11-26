// Every drop link is built here, and every drop page reads its drop here (F21c). `?id=` only for now: contract 0.12.1
// has no drop `code`; `?code=` (routes.md, Appendix A3) comes with F23/F25 once 0.13.x is synced, in these two
// functions and `useDropId()`. V1 screens keep their own links until they're deleted.
import type { ROUTES } from "../routes";
import { isDropId } from "./drop-id";

/** The pages that show one drop (`needsDrop` in routes.ts). */
export type DropPath = Extract<(typeof ROUTES)[number], { needsDrop: true }>["path"];

/**
 * The link to a drop's page: `/drop/joined/?id=<id>` (the trailing slash the export writes pages with), then `query`,
 * encoded. `null` for an id that isn't a drop id: it is never linked (V1's rule, F09 Q8). The drop always comes first
 * and once: `query` can't carry another `id`.
 */
export function dropHref(
  path: DropPath,
  drop: { id: string },
  query: Record<string, string> = {},
): string | null {
  if (!isDropId(drop.id)) return null;
  const params = new URLSearchParams({ id: drop.id });
  for (const [name, value] of Object.entries(query)) if (name !== "id") params.append(name, value);
  return `${path}/?${params}`;
}

/** The drop a page's URL names: `{ id }` for a drop id, else `null` (garbage, a `?code=` until F25, nothing). */
export function readDropRef(params: Pick<URLSearchParams, "get">): { id: string } | null {
  const id = params.get("id");
  return isDropId(id) ? { id } : null;
}
