// The `drops` area's reads (`/drops…` but a drop's registrations, the user's own state in it and its bids, F22a's path
// rule): Home's lists, a drop's detail and its result. (V1's share text query went in F36: the share sheet builds
// its link from the drop's code, F31b.)
import { queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "../client";
import { toProblem, unwrap } from "../problem";
import type { components, paths } from "../schema";
import type { QueryPart } from "./keys";

/**
 * A Home tab: `GET /drops?status=` (contract 0.5.0: live = LIVE, PAUSED; upcoming = SCHEDULED; results = every final
 * status, POSTPONED included).
 */
export type DropsTab = NonNullable<paths["/drops"]["get"]["parameters"]["query"]>["status"];

const keys = {
  /** Every tab, with or without a session: what a join invalidates. */
  allDrops: ["drops"] as const,
  /**
   * One tab. `signedIn` is part of the key because a bearer token changes the answer (every item then carries
   * `isRegistered`): an anonymous answer is never served to a signed-in user.
   */
  drops: (tab: DropsTab, signedIn: boolean) => ["drops", tab, signedIn] as const,
  /** One drop's detail, with or without a session: what a join of that drop invalidates. */
  dropAll: (id: string) => ["drop", id] as const,
  /** `GET /drops/{dropId}`; `signedIn` for the same reason as `drops` (`isRegistered`). */
  drop: (id: string, signedIn: boolean) => ["drop", id, signedIn] as const,
  /**
   * `GET /drops/{dropId}/result` (D1–D4, F08a). `signedIn` is part of the key because a bearer token adds the caller's
   * part (`mine`, `refundedSantim`): an anonymous answer is never served to a signed-in user, nor the reverse.
   */
  result: (id: string, signedIn: boolean) => ["result", id, signedIn] as const,
  /**
   * `GET /drops/by-code/{code}` (F25): with `signedIn` it carries the session's token and its answer seeds the drop's
   * own read for that session (F57b); without, one answer serves everyone. `code` is normalised (`normalizeDropCode`).
   */
  byCode: (code: string, signedIn = false) => ["drop-code", code, signedIn] as const,
};

/**
 * `drops`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). A spectator holds the lists, the
 * detail and the result with `signedIn: false`.
 */
export const dropsPart = {
  keys,
  spectatorRoots: ["drops", "drop", "result", "drop-code"],
} satisfies QueryPart;

/** How long a tab's list counts as fresh: a quick app switch or Back doesn't refetch three tabs on 3G (perf P1). */
export const DROPS_STALE_MS = 60_000;

/**
 * A drop's lifetime (F57b, the owner's stance: "a drop's static part 10 min"): its product, terms and times change
 * rarely; its live fields come from the socket where a screen follows the drop, and Detail reads it again when the
 * socket disagrees (a start, an end, a move). A join invalidates it.
 */
export const DROP_STALE_MS = 10 * 60_000;

/** A result's lifetime: an ended result only changes when its prize is delivered or forfeited (its screen polls). */
export const RESULT_STALE_MS = 30_000;

/** The most pages one list is read to (200 drops): a server that keeps answering a cursor can't loop the app. */
const MAX_DROP_PAGES = 10;

/** One page of `GET /drops`. */
type DropsPage = paths["/drops"]["get"]["responses"]["200"]["content"]["application/json"];

/**
 * Every drop of one Home tab, page by page (pages of 20: `nextCursor` passed back as `cursor` with the same `status`,
 * F25b), so a caller can count and filter over the whole list; a drop that moved between pages while they were read is
 * kept once, and the reading stops at a cursor already followed or after {@link MAX_DROP_PAGES} pages. The answer keeps
 * the page's shape: `nextCursor` null once the list is whole, else the cursor it stopped at. Home and Drops read `live`
 * and `upcoming`; `results` grows with every drop ever held, so it would always read the cap's pages (keep it off). `signedIn` must say whether `api` sends a bearer token now: pass the session's
 * state, and enable the query only once the session has settled. With `signedIn: false` the request never carries a
 * token (`asSpectator`), so the spectator's key never holds one user's answer (F02e). Fresh for {@link DROPS_STALE_MS};
 * after that a focus or a remount refetches it (a "Live" badge is corrected then). A join invalidates it at once.
 */
export function dropsQuery(api: ApiClient, tab: DropsTab, signedIn: boolean) {
  return queryOptions({
    queryKey: keys.drops(tab, signedIn),
    staleTime: DROPS_STALE_MS,
    queryFn: async ({ signal }) => {
      const items: DropsPage["items"] = [];
      const seenIds = new Set<string>();
      const followed = new Set<string>();
      let cursor: string | null = null;
      let unread: string | null = null;
      for (let page = 0; page < MAX_DROP_PAGES; page += 1) {
        const answer: DropsPage = await unwrap(
          api.GET("/drops", {
            params: { query: cursor === null ? { status: tab } : { status: tab, cursor } },
            middleware: signedIn ? [] : [asSpectator],
            signal,
          }),
        );
        for (const item of answer.items) {
          if (seenIds.has(item.id)) continue;
          seenIds.add(item.id);
          items.push(item);
        }
        unread = answer.nextCursor;
        if (unread === null || followed.has(unread)) break;
        followed.add(unread);
        cursor = unread;
      }
      // Null only when the server said there was no more; a list cut at the cap or at a repeated cursor keeps the
      // cursor it didn't follow, so a caller that counts can tell (contract review C1).
      const all: DropsPage = { items, nextCursor: unread };
      return all;
    },
  });
}

/**
 * A3's drop (`GET /drops/{dropId}`): product, ladder, phases, max spend, the registration window and, with a session,
 * `isRegistered`. `signedIn` must say whether `api` sends a bearer token now; enable it once the session has settled.
 * With `signedIn: false` the request never carries a token (`asSpectator`, F02e).
 */
export function dropQuery(api: ApiClient, id: string, signedIn: boolean) {
  return queryOptions({
    queryKey: keys.drop(id, signedIn),
    // Coming back from telebirr's sheet or the share sheet doesn't refetch it on 3G (perf P2); a join invalidates it.
    staleTime: DROP_STALE_MS,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/drops/{dropId}", {
          params: { path: { dropId: id } },
          middleware: signedIn ? [] : [asSpectator],
          signal,
        }),
      ),
  });
}

/**
 * D1–D4's result (`GET /drops/{dropId}/result`): the status, the winner's handle, the total bids, the cancel reason and,
 * with a session, the caller's part (`mine`, `refundedSantim`). `signedIn` must say whether `api` sends a bearer token
 * now; enable it once the session has settled. With `signedIn: false` the request never carries a token (`asSpectator`,
 * F02e). Fresh for {@link RESULT_STALE_MS}.
 */
export function resultQuery(api: ApiClient, id: string, signedIn: boolean) {
  return queryOptions({
    queryKey: keys.result(id, signedIn),
    staleTime: RESULT_STALE_MS,
    // `null`: the drop isn't over, so there is no result yet (409 INVALID_STATE, contract 0.12.0). Every other
    // refusal stays an error.
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/drops/{dropId}/result", {
          params: { path: { dropId: id } },
          middleware: signedIn ? [] : [asSpectator],
          signal,
        }),
      ).catch((error: unknown) => {
        if (toProblem(error).code === "INVALID_STATE") return null;
        throw error;
      }),
  });
}

/** The contract's drop code: `DR-` and five Crockford base-32 characters (no I, L, O, U). */
const DROP_CODE = /^DR-[0-9A-HJKMNP-TV-Z]{5}$/;

/**
 * A code as a person types or a link carries it, as the API keys it: `dr-7k2q9`, `7K2Q9`, `DR7K2Q9` and `DR-7K2Q9`
 * are all `DR-7K2Q9` (0.13.7: with or without `DR-`; `DR` alone only before five characters), and Crockford's look-alikes are read as such (contract: O → 0, I and L → 1). Null for anything that
 * can't be a code (no request is worth sending for it).
 */
export function normalizeDropCode(raw: string): string | null {
  const upper = raw.trim().toUpperCase();
  const prefix = upper.startsWith("DR-") ? 3 : upper.length === 7 && upper.startsWith("DR") ? 2 : 0;
  const body = upper.slice(prefix).replaceAll("O", "0").replaceAll(/[IL]/g, "1");
  const code = `DR-${body}`;
  return DROP_CODE.test(code) ? code : null;
}

/**
 * A drop link by code (`?code=`, F25): `GET /drops/by-code/{code}`. `null` when no drop has that code (404 NOT_FOUND);
 * every other refusal stays an error. A code never changes and never moves to another drop, so the answer stays fresh.
 * Pass a normalised code (`normalizeDropCode`). The contract answers it "as `GET /drops/{dropId}` (the token is
 * optional)": with `signedIn` it sends the session's token, so the answer carries `isRegistered` and `seed` can put it
 * into the drop's own cache for that session before any screen reads it (F57b: a page opened by a code costs one call).
 * `signedIn` must say whether `api` sends a token now; without it the request never carries one (`asSpectator`).
 */
export function dropByCodeQuery(
  api: ApiClient,
  code: string,
  signedIn = false,
  seed?: (detail: components["schemas"]["DropDetail"]) => void,
) {
  return queryOptions({
    queryKey: keys.byCode(code, signedIn),
    staleTime: Infinity,
    queryFn: ({ signal }) => {
      // Paths are logged (0.13.7): only text that reads as a code leaves, in its normal form, whoever calls this
      // (review SEC2). Anything else is no drop, and nothing is sent.
      const normal = normalizeDropCode(code);
      if (normal === null) return Promise.resolve(null);
      return unwrap(
        api.GET("/drops/by-code/{code}", {
          params: { path: { code: normal } },
          middleware: signedIn ? [] : [asSpectator],
          signal,
        }),
      ).then(
        (detail) => {
          seed?.(detail);
          return detail;
        },
        (error: unknown) => {
          if (toProblem(error).code === "NOT_FOUND") return null;
          throw error;
        },
      );
    },
  });
}
