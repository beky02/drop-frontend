// Every drop link is built here, and every drop page reads its drop here (F21c). A drop is linked by its public `code`
// only (routes.md, Appendix A3; required since contract 0.13.23, F41); an old shared `?id=` link is sent on to its
// `?code=` by `useDropId()`. The unrouted V1 Detail keeps its own links until it goes.
import type { ROUTES } from "../routes";
import { normalizeDropCode } from "@drop/api";
import { isDropId } from "./drop-id";

/** The pages that show one drop (`needsDrop` in routes.ts). */
export type DropPath = Extract<(typeof ROUTES)[number], { needsDrop: true }>["path"];

/**
 * The link to a drop's page: `/drop/joined/?code=DR-7K2Q9` (the trailing slash the export writes pages with), then
 * `query`, encoded. `null` for a drop without a code: never linked by its id (F41). The drop always comes first and once:
 * `query` can't carry an `id` or another `code`.
 */
export function dropHref(
  path: DropPath,
  drop: { id?: string; code?: string | null },
  query: Record<string, string> = {},
): string | null {
  const code = drop.code ? normalizeDropCode(drop.code) : null;
  if (!code) return null;
  const params = new URLSearchParams({ code });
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

/** An old shared link's drop (`?id=`): `{ id }` for a drop id, else `null`; `useDropId()` sends it on to its `?code=`. */
export function readDropRef(params: Pick<URLSearchParams, "get">): { id: string } | null {
  const id = params.get("id");
  return isDropId(id) ? { id } : null;
}
