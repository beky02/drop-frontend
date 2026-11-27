"use client";

// The drop a page is for, from its URL (F21c). Every drop page gets its drop here. A `?code=` link (F25) is resolved
// through `GET /drops/by-code/{code}` to the drop's id; the page then reads the drop by id, as from an `?id=` link.
import { dropByCodeQuery, normalizeDropCode, type ApiClient } from "@drop/api";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { api as appApi } from "./api";
import { readDropRef } from "./links";

export type DropFromUrl =
  /** No `?id=` and no `?code=`: the page's own "no drop" view (V1 Fairness: its general page). */
  | { kind: "none" }
  /** A drop id: from `?id=`, or a `?code=` resolved. */
  | { kind: "id"; id: string }
  /** A `?code=` being looked up: the page shows its loading state. */
  | { kind: "resolving" }
  /** An `?id=` that isn't a drop id, a `?code=` no drop has, or one that couldn't be looked up: "not available". */
  | { kind: "unavailable" };

/** What the URL says, before a code is looked up. A valid `?id=` wins over a `?code=`. */
type UrlRef =
  | { kind: "none" }
  | { kind: "id"; id: string }
  | { kind: "code"; code: string }
  | { kind: "unavailable" };

function urlRef(params: Pick<URLSearchParams, "get">): UrlRef {
  const ref = readDropRef(params);
  if (ref) return { kind: "id", id: ref.id };
  const id = params.get("id");
  const rawCode = params.get("code");
  if (id === null && rawCode === null) return { kind: "none" };
  // An `?id=` that isn't one is not available, whatever else the link carries; so is a `?code=` that can't be one.
  const code = id === null && rawCode !== null ? normalizeDropCode(rawCode) : null;
  return code ? { kind: "code", code } : { kind: "unavailable" };
}

/** The URL's drop without a lookup: an `?id=`, none, or not available (a `?code=` needs `useDropId()`). */
export function dropFromParams(
  params: Pick<URLSearchParams, "get">,
): Exclude<DropFromUrl, { kind: "resolving" }> {
  const ref = urlRef(params);
  return ref.kind === "code" ? { kind: "unavailable" } : ref;
}

/** The URL's drop and, for a `?code=`, its lookup (one request per code; a code never changes). */
function useResolved(api: ApiClient) {
  const ref = urlRef(useSearchParams());
  const code = ref.kind === "code" ? ref.code : null;
  const lookup = useQuery({ ...dropByCodeQuery(api, code ?? ""), enabled: code !== null });
  let drop: DropFromUrl;
  if (ref.kind !== "code") drop = ref;
  else if (lookup.data) drop = { kind: "id", id: lookup.data.id };
  else if (lookup.data === null || lookup.isError) drop = { kind: "unavailable" };
  else drop = { kind: "resolving" };
  return { drop, code };
}

/**
 * The page's drop. Reads `useSearchParams()`: call it inside the page's `<Suspense>` (static export). A new object on
 * each render: depend on `drop.kind` and `drop.id`, not on the object.
 */
export function useDropId(api: ApiClient = appApi): DropFromUrl {
  return useResolved(api).drop;
}

/**
 * The V1 screens' string, until they're deleted (F36): the drop id; `null` for no drop; `""` for one that isn't
 * available, which every V1 screen already reads as "not available" (a non-UUID string). While a `?code=` is looked
 * up it suspends: the page's `<Suspense>` shows its fallback, never a flash of "not available".
 */
export function useV1DropId(api: ApiClient = appApi): string | null {
  const client = useQueryClient();
  const { drop, code } = useResolved(api);
  if (drop.kind === "resolving" && code !== null) {
    // The same in-flight request as the query's (TanStack dedupes it); a failure resolves too and reads as not
    // available on the next render (the query's error).
    throw client.fetchQuery({ ...dropByCodeQuery(api, code), retry: 2 }).catch(() => null);
  }
  return drop.kind === "id" ? drop.id : drop.kind === "none" ? null : "";
}
