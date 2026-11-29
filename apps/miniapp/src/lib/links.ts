// Every drop link is built here, and every drop page reads its drop here (F21c). A drop the API sends with its `code`
// (0.13, B19) is linked by `?code=` (routes.md, Appendix A3; F27b), else by `?id=`; `useDropId()` reads both. V1 screens
// keep their own links until they're deleted.
import type { ROUTES } from "../routes";
import { normalizeDropCode } from "@drop/api";
import { isDropId } from "./drop-id";

/** The pages that show one drop (`needsDrop` in routes.ts). */
export type DropPath = Extract<(typeof ROUTES)[number], { needsDrop: true }>["path"];

/**
 * The link to a drop's page: `/drop/joined/?code=DR-7K2Q9` when the drop has a code, else `?id=<id>` (the trailing slash
 * the export writes pages with), then `query`, encoded. `null` for a drop with neither a code nor a drop id: it is never
 * linked (V1's rule, F09 Q8). The drop always comes first and once: `query` can't carry another `id` or `code`.
 */
export function dropHref(
  path: DropPath,
  drop: { id: string; code?: string | null },
  query: Record<string, string> = {},
): string | null {
  const code = drop.code ? normalizeDropCode(drop.code) : null;
  if (!code && !isDropId(drop.id)) return null;
  const params = new URLSearchParams(code ? { code } : { id: drop.id });
  for (const [name, value] of Object.entries(query)) {
    if (name !== "id" && name !== "code") params.append(name, value);
  }
  return `${path}/?${params}`;
}

/** Help with the drop a report is about (I5, F34c): `/help/?code=DR-7K2Q9`; plain `/help/` without a code. */
export function helpHref(code: string | null | undefined): `/${string}` {
  const normal = code ? normalizeDropCode(code) : null;
  return normal ? `/help/?${new URLSearchParams({ code: normal })}` : "/help/";
}

/** The drop a page's URL names: `{ id }` for a drop id, else `null` (garbage, a `?code=` until F25, nothing). */
export function readDropRef(params: Pick<URLSearchParams, "get">): { id: string } | null {
  const id = params.get("id");
  return isDropId(id) ? { id } : null;
}
