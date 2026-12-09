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
   * One tab, read without a token for everyone (0.13.35, B31: the server shares the anonymous answer for a few
   * seconds), so the key is public (`false`); "joined" comes from the user's own `GET /me/drops` (F64).
   */
  drops: (tab: DropsTab) => ["drops", tab, false] as const,
  /**
   * The latest finished drops, the results tab's first page alone (F101: Fairness's "Every bid is on record"), read
   * without a token (B31's shared answer), so the key is public.
   */
  recentResults: ["drops", "recent", false] as const,
  /** One drop's detail, with or without a session: what a join of that drop invalidates. */
  dropAll: (id: string) => ["drop", id] as const,
  /** `GET /drops/{dropId}`, read without a token for everyone (B31's shared answer); "joined" from the drop's `/me`. */
  drop: (id: string) => ["drop", id, false] as const,
  /**
   * `GET /drops/{dropId}/result` (D1–D4, F08a). `mine` is part of the key because a bearer token adds the caller's
   * part (`mine`, `refundedSantim`): sent only where the screen shows it (F64), else the shared anonymous answer.
   */
  result: (id: string, mine: boolean) => ["result", id, mine] as const,
  /**
   * `GET /drops/by-code/{code}` (F25), read without a token: one shared answer serves everyone, and it seeds the drop's
   * own public read (F57b, F64). `code` is normalised (`normalizeDropCode`).
   */
  byCode: (code: string) => ["drop-code", code, false] as const,
};

/**
 * `drops`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). The public reads' keys (the lists, a
 * drop, by-code, a result without the caller's part) end in `false`: every identity's alike (B31; F64).
 */
export const dropsPart = {
  keys,
  spectatorRoots: ["drops", "drop", "result", "drop-code"],
} satisfies QueryPart;

/** How long a tab's list counts as fresh: a quick app switch or Back doesn't refetch three tabs on 3G (perf P1). */
export const DROPS_STALE_MS = 60_000;

/**
 * A drop's lifetime while it isn't final (F66b item 9; was F57b's 10 min "static part"): its start and status change
 * (an admin's postpone, the start, the end), so it lives as the lists do. Its live fields come from the socket where a
 * screen follows the drop, and Detail reads it again when the socket disagrees; the socket's lifecycle events and
 * another read's different start or status mark it stale; a join invalidates it.
 */
export const DROP_STALE_MS = DROPS_STALE_MS;

/**
 * The statuses of a drop that has ended (F75 R8, the PM's cache policy of 5 Dec 2026: final data is read once per app
 * session): its read stays fresh for good. AWARDED is one now (it still moves to FULFILLED or FORFEITED, which the
 * claim's own screens read; was review C2). POSTPONED is the old funding gate's final stop (0.13.34). CLOSED isn't one:
 * reserved, it would be an ended drop whose result is still coming (review C2).
 */
export const FINAL_DROP_STATUSES: ReadonlySet<components["schemas"]["DropStatus"]> = new Set([
  "AWARDED",
  "NO_WINNER",
  "FULFILLED",
  "FORFEITED",
  "CANCELLED",
  "POSTPONED",
]);

/**
 * How long final data stays in memory after its last screen closed (F75 R8): an ended drop reopened within the hour reads
 * nothing (TanStack's default is 5 min). For an ended drop's read, by-code, result, latest bids, bid log and drop/me.
 */
export const FINAL_GC_MS = 60 * 60_000;

/** A drop read's lifetime: forever once final, else {@link DROP_STALE_MS}. */
export const dropStaleTime = (query: {
  state: { data: Pick<components["schemas"]["DropDetail"], "status"> | undefined };
}) =>
  query.state.data && FINAL_DROP_STATUSES.has(query.state.data.status) ? Infinity : DROP_STALE_MS;

/**
 * A result's lifetime while it can still change for its reader: the winner's own AWARDED result moves when the prize is
 * claimed, delivered or forfeited (the claim's writes invalidate it).
 */
export const RESULT_STALE_MS = 30_000;

/**
 * A result read's lifetime (F75 D6: an ended drop is read once per session, at 10,000 players): forever, except the
 * winner's own AWARDED result, and `null` (not over yet: the result screen asks again), each {@link RESULT_STALE_MS}.
 */
export const resultStaleTime = (query: {
  state: { data: components["schemas"]["DropResult"] | null | undefined };
}) => {
  const data = query.state.data;
  if (!data) return RESULT_STALE_MS;
  return data.status === "AWARDED" && data.mine?.won === true ? RESULT_STALE_MS : Infinity;
};

/** The most pages one list is read to (200 drops): a server that keeps answering a cursor can't loop the app. */
const MAX_DROP_PAGES = 10;

/** One page of `GET /drops`. */
type DropsPage = paths["/drops"]["get"]["responses"]["200"]["content"]["application/json"];

/**
 * Every drop of one Home tab, page by page (pages of 20: `nextCursor` passed back as `cursor` with the same `status`,
 * F25b), so a caller can count and filter over the whole list; a drop that moved between pages while they were read is
 * kept once, and the reading stops at a cursor already followed or after {@link MAX_DROP_PAGES} pages. The answer keeps
 * the page's shape: `nextCursor` null once the list is whole, else the cursor it stopped at. Home and Drops read `live`
 * and `upcoming`; `results` grows with every drop ever held, so it would always read the cap's pages (keep it off).
 * Never with a token (`asSpectator`; 0.13.35, B31: the server shares the anonymous answer for a few seconds), so the
 * answers carry no `isRegistered`: "joined" comes from the user's own `GET /me/drops` (`useJoined`, F64). Fresh for
 * {@link DROPS_STALE_MS}; after that a focus or a remount refetches it (a "Live" badge is corrected then). A join
 * invalidates it at once.
 */
export function dropsQuery(api: ApiClient, tab: DropsTab) {
  return queryOptions({
    queryKey: keys.drops(tab),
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
            middleware: [asSpectator],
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
 * The latest finished drops (F101, Fairness's "Every bid is on record"): the first page of `GET /drops?status=results`
 * only (newest first: the contract's every final status, CANCELLED included), never the next ones; `dropsQuery` would
 * read up to {@link MAX_DROP_PAGES} pages of a list that grows with every drop held. Without a token (`asSpectator`,
 * B31's shared answer), fresh for {@link DROPS_STALE_MS}.
 */
export function recentResultsQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.recentResults,
    staleTime: DROPS_STALE_MS,
    // The page as served, like every other entry under `["drops"]` (their readers walk `.items`; review Q1).
    queryFn: ({ signal }): Promise<DropsPage> =>
      unwrap(
        api.GET("/drops", {
          params: { query: { status: "results" } },
          middleware: [asSpectator],
          signal,
        }),
      ),
  });
}

/**
 * A3's drop (`GET /drops/{dropId}`): product, ladder, phases, max spend and the registration window. Never with a token
 * (`asSpectator`; 0.13.35, B31's shared answer), so no `isRegistered`: "joined" comes from the user's own reads,
 * `GET /me/drops` or the drop's `GET /drops/{dropId}/me` (F64).
 */
export function dropQuery(api: ApiClient, id: string) {
  return queryOptions({
    queryKey: keys.drop(id),
    // Fresh for 60 s while not final (F66b item 9): a quick return from telebirr's or the share sheet reads nothing.
    staleTime: dropStaleTime,
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/drops/{dropId}", {
          params: { path: { dropId: id } },
          middleware: [asSpectator],
          signal,
        }),
      ),
  });
}

/**
 * D1–D4's result (`GET /drops/{dropId}/result`): the status, the winner's handle, the total bids, the cancel reason and,
 * with `mine`, the caller's part (`mine`, `refundedSantim`): the token goes only where the screen shows it (a signed-in
 * result screen; F64), else the request never carries one (`asSpectator`) and gets the shared anonymous answer. Fresh as {@link resultStaleTime} says.
 */
export function resultQuery(api: ApiClient, id: string, mine: boolean) {
  return queryOptions({
    queryKey: keys.result(id, mine),
    staleTime: resultStaleTime,
    gcTime: FINAL_GC_MS, // a result is final data (F75 R8)
    // `null`: the drop isn't over, so there is no result yet (409 INVALID_STATE, contract 0.12.0). Every other
    // refusal stays an error.
    queryFn: ({ signal }) =>
      unwrap(
        api.GET("/drops/{dropId}/result", {
          params: { path: { dropId: id } },
          middleware: mine ? [] : [asSpectator],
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
 * Pass a normalised code (`normalizeDropCode`). Never with a token (B31: the shared anonymous answer, "as
 * `GET /drops/{dropId}`"), so `seed` can put it into the drop's own public read before any screen reads it (F57b, F64:
 * a page opened by a code costs one call for the drop).
 */
export function dropByCodeQuery(
  api: ApiClient,
  code: string,
  seed?: (detail: components["schemas"]["DropDetail"]) => void,
) {
  return queryOptions({
    queryKey: keys.byCode(code),
    staleTime: Infinity,
    // Kept (F75 R8): a code never moves, so a drop opened again by its code reads nothing.
    gcTime: FINAL_GC_MS,
    queryFn: ({ signal }) => {
      // Paths are logged (0.13.7): only text that reads as a code leaves, in its normal form, whoever calls this
      // (review SEC2). Anything else is no drop, and nothing is sent.
      const normal = normalizeDropCode(code);
      if (normal === null) return Promise.resolve(null);
      return unwrap(
        api.GET("/drops/by-code/{code}", {
          params: { path: { code: normal } },
          middleware: [asSpectator],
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
