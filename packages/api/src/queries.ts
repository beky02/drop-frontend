// Query keys and options shared by the features that read the same data (F02b: `/me` for the locale; F04 Home reads
// drops and the wallet, F04b/F07/F10 too). Keys hold every input; after a write, invalidate the key, never patch the
// cache.
import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import { asSpectator, type ApiClient } from "./client";
import { toProblem, unwrap } from "./problem";
import type { paths } from "./schema";

/**
 * A Home tab: `GET /drops?status=` (contract 0.5.0: live = LIVE, PAUSED; upcoming = SCHEDULED; results = every final
 * status, POSTPONED included).
 */
export type DropsTab = NonNullable<paths["/drops"]["get"]["parameters"]["query"]>["status"];

export const queryKeys = {
  me: ["me"] as const,
  wallet: ["wallet"] as const,
  /** Every tab, with or without a session: what a join invalidates. */
  allDrops: ["drops"] as const,
  /**
   * One tab. `signedIn` is part of the key because a bearer token changes the answer (every item then carries
   * `isRegistered`): an anonymous answer is never served to a signed-in user.
   */
  drops: (tab: DropsTab, signedIn: boolean) => ["drops", tab, signedIn] as const,
  /** One drop's detail, with or without a session: what a join of that drop invalidates. */
  dropAll: (id: string) => ["drop", id] as const,
  /** `GET /drops/{dropId}`; `signedIn` for the same reason as {@link queryKeys.drops} (`isRegistered`). */
  drop: (id: string, signedIn: boolean) => ["drop", id, signedIn] as const,
  /**
   * `GET /drops/{dropId}/me` (signed in only): under the drop's prefix, so a join of the drop refreshes it; the live
   * socket's snapshots and a cancelled or postponed drop invalidate it too (F05b, contract request 005).
   */
  dropMe: (id: string) => ["drop", id, "me"] as const,
  /**
   * `GET /drops/{dropId}/result` (D1–D4, F08a). `signedIn` is part of the key because a bearer token adds the caller's
   * part (`mine`, `refundedSantim`): an anonymous answer is never served to a signed-in user, nor the reverse.
   */
  result: (id: string, signedIn: boolean) => ["result", id, signedIn] as const,
  /** `GET /drops/{dropId}/share`: its text is in the user's language, so the locale is part of the key. */
  share: (id: string, locale: string) => ["share", id, locale] as const,
  /** `GET /awards/{dropId}` (E1–E3, G7, F09): the winner's claim, with their KYC name and contact phone. */
  award: (id: string) => ["award", id] as const,
  /** `GET /drops/{dropId}/bids`, the public bid log (F4, F10b): read without a token, so `false` like a spectator's. */
  bidLog: (id: string) => ["bidLog", id, false] as const,
  /** `GET /public/hash/daily/{date}` (F4, F10b): public, read without a token. */
  dailyRoot: (date: string) => ["dailyRoot", date, false] as const,
};

/** The roots of keys a spectator can hold: with `signedIn: false` they are answered without a token. */
const SPECTATOR_ROOTS = new Set<unknown>(["drops", "drop", "result", "bidLog", "dailyRoot"]);

/**
 * Whether a query holds one user's data (F02d): every query answered for the user's token. The mini-app removes them
 * all when the session hands over to another identity, so the next user never sees the previous one's. The only
 * public ones are the spectator's reads, `drops`/`drop`/`result` with `signedIn: false`, and the public fairness reads
 * (`bidLog`, `dailyRoot`, always without a token); any other key, including one this doesn't know, counts as the user's. A new key in `queryKeys` gets a row in queries.test.ts.
 */
export function isUserScopedKey(queryKey: readonly unknown[]): boolean {
  const [root, , signedIn] = queryKey;
  return !(SPECTATOR_ROOTS.has(root) && signedIn === false);
}

/** `GET /me`: profile, limits, today's spend, preferences (the locale), break status. */
export function meQuery(api: ApiClient) {
  return queryOptions({ queryKey: queryKeys.me, queryFn: () => unwrap(api.GET("/me")) });
}

/** `GET /wallet`: balance, free tokens, today's spend (Home's chips, F10's wallet). */
export function walletQuery(api: ApiClient) {
  return queryOptions({ queryKey: queryKeys.wallet, queryFn: () => unwrap(api.GET("/wallet")) });
}

/** `GET /drops/{dropId}/me`: the user's own state in a drop (joined, bids used, spent, next fee, leading). */
export function dropMeQuery(api: ApiClient, id: string) {
  return queryOptions({
    queryKey: queryKeys.dropMe(id),
    queryFn: () => unwrap(api.GET("/drops/{dropId}/me", { params: { path: { dropId: id } } })),
  });
}

/** How long a tab's list counts as fresh: a quick app switch or Back doesn't refetch three tabs on 3G (perf P1). */
export const DROPS_STALE_MS = 30_000;

/**
 * The first page (20) of one Home tab. `signedIn` must say whether `api` sends a bearer token now: pass the session's
 * state, and enable the query only once the session has settled. With `signedIn: false` the request never carries a
 * token (`asSpectator`), so the spectator's key never holds one user's answer (F02e). Fresh for {@link DROPS_STALE_MS}; after that a
 * focus or a remount refetches it (a "Live" badge is corrected then). A join invalidates it at once.
 */
export function dropsQuery(api: ApiClient, tab: DropsTab, signedIn: boolean) {
  return queryOptions({
    queryKey: queryKeys.drops(tab, signedIn),
    staleTime: DROPS_STALE_MS,
    queryFn: () =>
      unwrap(
        api.GET("/drops", {
          params: { query: { status: tab } },
          middleware: signedIn ? [] : [asSpectator],
        }),
      ),
  });
}

/**
 * A3's drop (`GET /drops/{dropId}`): product, ladder, phases, max spend, the registration window and, with a session,
 * `isRegistered`. `signedIn` must say whether `api` sends a bearer token now; enable it once the session has settled.
 * With `signedIn: false` the request never carries a token (`asSpectator`, F02e).
 */
export function dropQuery(api: ApiClient, id: string, signedIn: boolean) {
  return queryOptions({
    queryKey: queryKeys.drop(id, signedIn),
    // Coming back from telebirr's sheet or the share sheet doesn't refetch it on 3G (perf P2); a join invalidates it.
    staleTime: DROPS_STALE_MS,
    queryFn: () =>
      unwrap(
        api.GET("/drops/{dropId}", {
          params: { path: { dropId: id } },
          middleware: signedIn ? [] : [asSpectator],
        }),
      ),
  });
}

/**
 * A3's share link and text (`GET /drops/{dropId}/share`, a session only). The answer only changes with the drop's
 * start or fee, which never change once published, so it is fetched once per drop and locale.
 */
export function shareQuery(api: ApiClient, id: string, locale: string) {
  return queryOptions({
    queryKey: queryKeys.share(id, locale),
    staleTime: Infinity,
    queryFn: () => unwrap(api.GET("/drops/{dropId}/share", { params: { path: { dropId: id } } })),
  });
}

/**
 * D1–D4's result (`GET /drops/{dropId}/result`): the status, the winner's handle, the total bids, the cancel reason and,
 * with a session, the caller's part (`mine`, `refundedSantim`). `signedIn` must say whether `api` sends a bearer token
 * now; enable it once the session has settled. With `signedIn: false` the request never carries a token (`asSpectator`,
 * F02e). Fresh for {@link DROPS_STALE_MS}: an ended result only changes when its prize is delivered or forfeited.
 */
export function resultQuery(api: ApiClient, id: string, signedIn: boolean) {
  return queryOptions({
    queryKey: queryKeys.result(id, signedIn),
    staleTime: DROPS_STALE_MS,
    // `null`: the drop isn't over, so there is no result yet (409 INVALID_STATE, contract 0.12.0). Every other
    // refusal stays an error.
    queryFn: () =>
      unwrap(
        api.GET("/drops/{dropId}/result", {
          params: { path: { dropId: id } },
          middleware: signedIn ? [] : [asSpectator],
        }),
      ).catch((error: unknown) => {
        if (toProblem(error).code === "INVALID_STATE") return null;
        throw error;
      }),
  });
}

/**
 * E1–E3 and G7's claim (`GET /awards/{dropId}`, a session only): its status, the KYC name, the contact phone, the calls,
 * the agreed slot and the deadline. Only the winner gets an answer; everyone else 403 FORBIDDEN (contract 0.11.0), also
 * for a drop without an award or an unknown id. After a claim or callback write, invalidate it: never patch it.
 */
export function awardQuery(api: ApiClient, id: string) {
  return queryOptions({
    queryKey: queryKeys.award(id),
    queryFn: () => unwrap(api.GET("/awards/{dropId}", { params: { path: { dropId: id } } })),
  });
}

/** A published day's root (`GET /public/hash/daily/{date}` 200): the contract has it inline, so it is named here. */
export type DailyRoot =
  paths["/public/hash/daily/{date}"]["get"]["responses"][200]["content"]["application/json"];

/** Rows per page of the public bid log (the contract's default; at most 500). */
export const BID_LOG_PAGE = 100;

/**
 * F4's bid log (`GET /drops/{dropId}/bids`, F10b): the drop's accepted bids in `seq` order, {@link BID_LOG_PAGE} a
 * page. `afterSeq` is exclusive, so the next page starts after the last row's `seq`; a page shorter than the limit
 * means the log ends there for now (a LIVE drop gets more). Public: never sends a token, so it holds nobody's data.
 */
export function bidLogQuery(api: ApiClient, id: string) {
  return infiniteQueryOptions({
    queryKey: queryKeys.bidLog(id),
    initialPageParam: 0,
    queryFn: ({ pageParam }) =>
      unwrap(
        api.GET("/drops/{dropId}/bids", {
          params: { path: { dropId: id }, query: { afterSeq: pageParam, limit: BID_LOG_PAGE } },
          middleware: [asSpectator],
        }),
      ),
    getNextPageParam: (last) =>
      last.items.length === BID_LOG_PAGE ? last.items.at(-1)?.seq : undefined,
  });
}

/**
 * F4's daily root (`GET /public/hash/daily/{date}`, F10b) for an Africa/Addis_Ababa `YYYY-MM-DD` day. `null`: that day
 * isn't published yet (404, from 00:05 Addis the next day). Once published a root never changes, so it stays fresh; a
 * `null` is asked again on the next mount or focus. Public: never sends a token.
 */
export function dailyRootQuery(api: ApiClient, date: string) {
  return queryOptions({
    queryKey: queryKeys.dailyRoot(date),
    staleTime: (query) => (query.state.data ? Infinity : 0),
    queryFn: () =>
      unwrap(
        api.GET("/public/hash/daily/{date}", {
          params: { path: { date } },
          middleware: [asSpectator],
        }),
      ).catch((error: unknown) => {
        if (toProblem(error).code === "NOT_FOUND") return null;
        throw error;
      }),
  });
}
