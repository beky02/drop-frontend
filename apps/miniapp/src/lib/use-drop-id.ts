"use client";

// The drop a page is for, from its URL (F21c). Every drop page gets its drop here. A `?code=` link (F25) is resolved
// through `GET /drops/by-code/{code}` to the drop's id, once the session has settled and with its token: that answer is
// the drop itself (`isRegistered` included), so it seeds the drop's own read for the session and the page reads nothing
// more (F57b). An old shared `?id=` link is sent on to the same page by its `?code=` (F41).
import {
  dropByCodeQuery,
  dropQuery,
  normalizeDropCode,
  toProblem,
  type ApiClient,
} from "@drop/api";
import { useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { api as appApi, session as appSession } from "./api";
import type { Session } from "./session";
import { useSettledSession } from "./use-settled-session";
import { readDropRef } from "./links";

export type DropFromUrl =
  /** No `?id=` and no `?code=`: the page's own "no drop" view (V1 Fairness: its general page). */
  | { kind: "none" }
  /**
   * A drop id: a `?code=` resolved, with that code (normalised), so a page links by it before its own read answers or
   * when that read fails (F41 review L1); or, for V1 only, an `?id=` read as it is (`code: null`).
   */
  | { kind: "id"; id: string; code: string | null }
  /** A `?code=` being looked up: the page shows its loading state. */
  | { kind: "resolving" }
  /**
   * A `?code=` lookup that failed: the page's offline state when no answer came (`offline`), else its error state; both
   * with Try again (F12a Q2).
   */
  | { kind: "error"; offline: boolean; retry: () => void }
  /**
   * An `?id=` that isn't a drop id, a `?code=` that can't be one or that no drop has (404), or a build whose backend
   * doesn't serve codes yet (live mode before B19: the contract's gate refuses the lookup): "not available".
   */
  | { kind: "unavailable" };

/** What the URL says, before a code is looked up. A valid `?id=` wins over a `?code=`. */
type UrlRef =
  | { kind: "none" }
  | { kind: "id"; id: string; code: null }
  | { kind: "code"; code: string }
  | { kind: "unavailable" };

function urlRef(params: Pick<URLSearchParams, "get">): UrlRef {
  const ref = readDropRef(params);
  if (ref) return { kind: "id", id: ref.id, code: null };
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

/**
 * The by-code lookup for this session: its answer seeds `/drops/{id}`'s cache under the same session (F57b), so the
 * page's own read of the drop finds it fresh.
 */
function lookupOptions(api: ApiClient, code: string, signedIn: boolean, client: QueryClient) {
  return dropByCodeQuery(api, code, signedIn, (detail) =>
    client.setQueryData(dropQuery(api, detail.id, signedIn).queryKey, detail),
  );
}

/** The URL's drop and, for a `?code=`, its lookup (one request per code and session; a code never changes). */
function useResolved(api: ApiClient, session: Session) {
  const client = useQueryClient();
  const { settled, signedIn } = useSettledSession(session);
  const ref = urlRef(useSearchParams());
  const code = ref.kind === "code" ? ref.code : null;
  // A failed lookup stays failed until the page's Try again (`retryOnMount: false`): a suspended V1 page that mounted
  // again would otherwise start it over, and suspend again, forever. It waits for the session: with its token the
  // answer is the session's drop (F57b).
  const lookup = useQuery({
    ...lookupOptions(api, code ?? "", signedIn, client),
    enabled: code !== null && settled,
    retryOnMount: false,
  });
  let drop: DropFromUrl;
  if (ref.kind !== "code") drop = ref;
  else if (lookup.data) drop = { kind: "id", id: lookup.data.id, code: ref.code };
  else if (lookup.data === null) drop = { kind: "unavailable" };
  else if (lookup.isError) {
    const problem = toProblem(lookup.error).code;
    drop =
      problem === "NOT_AVAILABLE_YET"
        ? { kind: "unavailable" }
        : { kind: "error", offline: problem === "NETWORK", retry: () => void lookup.refetch() };
  } else drop = { kind: "resolving" };
  return { drop, code, oldId: ref.kind === "id" ? ref.id : null, signedIn, client };
}

/**
 * An old shared link (`?id=`, F41): links are by code only now, so the drop is read by its id and the same page replaces
 * the URL with its `?code=` (other params kept, the id dropped); meanwhile it is resolving, never the page by its id. No
 * such drop: not available. The new URL is the path and the API's code (normalised), never anything from the query.
 */
function useOldLink(api: ApiClient, oldId: string | null): DropFromUrl {
  const params = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  // The new URL is a path of the app's own: one that would read as another host (`//host`, `/\host`) is not available,
  // and nothing is read for it (F41 security SEC1).
  const inApp = pathname.startsWith("/") && !/^\/[/\\]/.test(pathname);
  const read = useQuery({
    ...dropQuery(api, oldId ?? "", false),
    enabled: oldId !== null && inApp,
    retryOnMount: false,
  });
  const code = read.data?.code ? normalizeDropCode(read.data.code) : null;
  let target: string | null = null;
  if (code && inApp) {
    const next = new URLSearchParams({ code });
    for (const [name, value] of params)
      if (name !== "id" && name !== "code") next.append(name, value);
    target = `${pathname}?${next}`;
  }
  // Once per target: a re-render (or a new router object) never replaces the page again (review Q7).
  const replaced = useRef<string | null>(null);
  useEffect(() => {
    if (!target || replaced.current === target) return;
    replaced.current = target;
    router.replace(target);
  }, [target, router]);
  if (!inApp || (read.data && !code)) return { kind: "unavailable" };
  if (read.isError) {
    const problem = toProblem(read.error).code;
    if (problem === "NOT_FOUND") return { kind: "unavailable" };
    return { kind: "error", offline: problem === "NETWORK", retry: () => void read.refetch() };
  }
  return { kind: "resolving" };
}

/**
 * The page's drop. Reads `useSearchParams()`: call it inside the page's `<Suspense>` (static export). A new object on
 * each render: depend on `drop.kind` and `drop.id`, not on the object.
 */
export function useDropId(api: ApiClient = appApi, session: Session = appSession): DropFromUrl {
  const { drop, oldId } = useResolved(api, session);
  const old = useOldLink(api, oldId);
  return oldId !== null ? old : drop;
}

/**
 * The V1 screens' string, until they're deleted (F36): the drop id; `null` for no drop; `""` for one that isn't
 * available, which every V1 screen already reads as "not available" (a non-UUID string). While a `?code=` is looked
 * up it suspends: the page's `<Suspense>` shows its fallback, never a flash of "not available". A failed lookup is
 * `""` too: V1 screens have no retry for a link (V2 pages read `useDropId()`'s `error`).
 */
export function useV1DropId(api: ApiClient = appApi, session: Session = appSession): string | null {
  const { drop, code, signedIn, client } = useResolved(api, session);
  if (drop.kind === "resolving" && code !== null) {
    // The same in-flight request as the query's (TanStack dedupes it), with the client's retry policy. A failure
    // resolves the promise too: the next render reads the query's error (kept by `retryOnMount: false`), never suspends.
    throw client.fetchQuery(lookupOptions(api, code, signedIn, client)).catch(() => null);
  }
  return drop.kind === "id" ? drop.id : drop.kind === "none" ? null : "";
}
