// The `me` area's reads (`/me…`, F22a's path rule): the user's own profile and drops, and the preferences write.
import { infiniteQueryOptions, queryOptions, type QueryClient } from "@tanstack/react-query";
import type { Middleware } from "openapi-fetch";
import type { ApiClient } from "../client";
import { idempotencyHeader, type IdempotencyKey } from "../idempotency";
import { unwrap } from "../problem";
import type { components } from "../schema";
import type { QueryPart } from "./keys";

/** `GET /me/drops`'s tabs. */
export type MyDropsTab = "active" | "finished";

const keys = {
  me: ["me"] as const,
  /** `GET /me/drops?tab=`: the user's own drops (B22). */
  myDrops: (tab: MyDropsTab) => ["myDrops", tab] as const,
  /** Both tabs and their pages: what a join, a bid or a live end invalidates (F57). */
  myDropsRoot: ["myDrops"] as const,
  /** My drops' pages (F30b): under the tab's key, so invalidating the tab refreshes both. */
  myDropsPages: (tab: MyDropsTab) => ["myDrops", tab, "pages"] as const,
};

/** `me`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const mePart = { keys, spectatorRoots: [] } satisfies QueryPart;

/**
 * `/me` is read **once a session** (the PM's cache classes, 5 Dec 2026, F75 architecture review §5; F57b had 5 min): a
 * screen's mount reads it only without a copy or once marked. It changes through the user's own writes, which mark it or
 * write their answer into it, and the bell reads it again on a return to the app (`BELL_RETURN_SPREAD_MS`).
 */
export const ME_STALE_MS = Infinity;

/**
 * The bell's read on a return to the app (the return rule: 30 s away) waits a random time under this (F75b, the review's
 * "the bell on return, jittered"): a "drop starting" SMS brings every player back in the same minute.
 */
export const BELL_RETURN_SPREAD_MS = 10_000;

/** The bell's lifetime (F57): a return to the app reads `/me` again once its copy is older than this. */
export const ME_FOCUS_STALE_MS = 10_000;

/** My drops' lifetime (F57b: 2 min); the app's joins, bids and live ends invalidate it. */
export const MY_DROPS_STALE_MS = 2 * 60_000;

/**
 * The bell's refetch policy, on the one reader that shows `unreadNotifications`, the shell's (`use-shell-data.ts`). The
 * contract (0.13.35, B31): "read on return and after the user's own actions, never on an interval". A return under the
 * app's return rule (30 s away) reads it again once it is older than 10 s, after a random wait under
 * `BELL_RETURN_SPREAD_MS` (the shell's own listener, F75b: TanStack's focus refetch would read it at once); the user's
 * own actions invalidate it (a read call reads it now; a join, a bid's outcome, a claim mark it, read when the header
 * shows again). The header mounts again on every return to a tab: that reads nothing unless `/me` was marked stale (F57
 * review Q1).
 */
export const meBellRefetch = {
  staleTime: ME_FOCUS_STALE_MS,
  refetchOnWindowFocus: false,
  refetchOnMount: (query: { state: { isInvalidated: boolean } }) => query.state.isInvalidated,
} as const;

/** `GET /me`: profile, limits, today's spend, preferences (the locale), break status, onboarding, the bell (B22). */
export function meQuery(api: ApiClient) {
  return queryOptions({
    queryKey: keys.me,
    staleTime: ME_STALE_MS,
    // A marked `/me` isn't read by a return through a screen's reader: the bell's jittered read is the return's (F75b).
    refetchOnWindowFocus: false,
    queryFn: ({ signal }) => unwrap(api.GET("/me", { signal })),
  });
}

/**
 * The user's drops (`GET /me/drops`, B22): `active` = scheduled, live and paused, live first then soonest start;
 * the first page (20), which is what Home's strip shows (F30's My drops pages on).
 */
/**
 * A page of `GET /me/drops` with the server's clock when it answered (`X-Server-Time`, every REST answer since 0.13.1;
 * null without one). A LIVE row whose `deadlineAt` had passed by then is past it for good — later bids are refused —
 * whatever the phone's clock says (F30d: "result coming").
 */
export interface MyDropsPage {
  items: components["schemas"]["MyDropRow"][];
  nextCursor: string | null;
  readAtServerMs: number | null;
}

async function readMyDrops(
  api: ApiClient,
  query: { tab: MyDropsTab; cursor?: string },
  signal: AbortSignal,
): Promise<MyDropsPage> {
  const answer = api.GET("/me/drops", { params: { query }, signal });
  const page = await unwrap(answer);
  const header = (await answer).response.headers.get("X-Server-Time")?.trim() ?? "";
  return { ...page, readAtServerMs: /^\d{1,16}$/.test(header) ? Number(header) : null };
}

export function myDropsQuery(api: ApiClient, tab: MyDropsTab) {
  return queryOptions({
    queryKey: keys.myDrops(tab),
    // 0.13.24: a drop that starts or ends between reads may be missed or doubled ("reload the tab from the first page
    // when you need it exact"): read again on a return past its lifetime, and after every write that changes it (F57).
    staleTime: MY_DROPS_STALE_MS,
    queryFn: ({ signal }) => readMyDrops(api, { tab }, signal),
  });
}

/**
 * My drops' pages (`GET /me/drops?tab=&cursor=`, B22; F30b): pages of 20, the next one from the last page's
 * `nextCursor` with the same tab, until it is null. The first page is the same request as `myDropsQuery`'s (Home's
 * Your drops, "joined"): its answer is written there too, so that key's next reader reads nothing (F75b: on staging
 * the room's Back without history opened My drops, then Home read the same page again 6 s later). A next page isn't
 * (its first page was read earlier), and `myDropsQuery`'s answer never replaces the pages (they may show more).
 */
export function myDropsPagesQuery(api: ApiClient, tab: MyDropsTab) {
  return infiniteQueryOptions({
    queryKey: keys.myDropsPages(tab),
    // 0.13.24: reload from the first page (an infinite query's refetch starts there) on a return past its lifetime.
    staleTime: MY_DROPS_STALE_MS,
    initialPageParam: null as string | null,
    queryFn: async ({ pageParam, signal, client }) => {
      const page = await readMyDrops(
        api,
        { tab, ...(pageParam === null ? {} : { cursor: pageParam }) },
        signal,
      );
      if (pageParam === null) client.setQueryData(keys.myDrops(tab), page);
      return page;
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** One mutation scope for every preferences `PATCH`: they go one at a time, so their answers land in order (F57b). */
export const PREFERENCES_SCOPE = { id: "me-preferences" } as const;

/**
 * A write's answer put into `/me`'s cache in place of reading `/me` again (F57b, the owner's "use those numbers"): only
 * what `update` changes; the rest of `/me` keeps its age, and a mark another write left on it stays (a join's or a
 * close's for its next reader), as does a read another write started, which is started again after the cancel that
 * keeps an older answer from landing over this one (review M2/Q1). Only the acting identity's answer: the caller checks
 * that it is still the one on screen (a hand-over removed its cache). No `/me` yet: nothing is written.
 */
export async function writeIntoMe(
  queryClient: QueryClient,
  update: (me: components["schemas"]["Me"]) => components["schemas"]["Me"],
) {
  const before = queryClient.getQueryState(keys.me);
  const marked = before?.isInvalidated ?? false;
  const reading = before?.fetchStatus === "fetching";
  await queryClient.cancelQueries({ queryKey: keys.me, exact: true });
  const held = queryClient.getQueryState(keys.me);
  queryClient.setQueryData<components["schemas"]["Me"]>(
    keys.me,
    (me) => me && update(me),
    held?.dataUpdatedAt ? { updatedAt: held.dataUpdatedAt } : undefined,
  );
  if (marked || reading) {
    void queryClient.invalidateQueries({
      queryKey: keys.me,
      exact: true,
      refetchType: reading ? "active" : "none",
    });
  }
}

/**
 * A preferences `PATCH`'s answer is the saved preferences (the contract): written into `/me` (`writeIntoMe`), with
 * `onboarding.checklistHidden`, which the contract defines as `preferences.homeChecklistHidden` (review C1). Only those
 * change.
 */
export function writeSavedPreferences(
  queryClient: QueryClient,
  preferences: components["schemas"]["Preferences"],
) {
  return writeIntoMe(queryClient, (me) => ({
    ...me,
    preferences,
    onboarding: { ...me.onboarding, checklistHidden: preferences.homeChecklistHidden },
  }));
}

/**
 * `PATCH /me/preferences` (one `Idempotency-Key` per user action, reused on its retries): the answer is the saved
 * preferences, which the caller writes into `/me` (`writeSavedPreferences`, F57b); a refusal or an unknown outcome
 * reads `/me` again.
 */
export function patchPreferences(
  api: ApiClient,
  {
    key,
    body,
    middleware,
  }: {
    key: IdempotencyKey;
    body: components["schemas"]["PreferencesPatch"];
    middleware?: Middleware[];
  },
) {
  return unwrap(
    api.PATCH("/me/preferences", {
      params: { header: idempotencyHeader(key) },
      body,
      ...(middleware ? { middleware } : {}),
    }),
  );
}

/**
 * `PATCH /me/handle` (F30c; O13: once per 30 days, never around a joined drop): one `Idempotency-Key` per tap, reused
 * on a resend of the same handle (the same key with another body is 422). The answer says when the next change is
 * allowed; the caller invalidates `/me` (never patches it).
 */
export function patchHandle(
  api: ApiClient,
  { key, handle, middleware }: { key: IdempotencyKey; handle: string; middleware?: Middleware[] },
) {
  return unwrap(
    api.PATCH("/me/handle", {
      params: { header: idempotencyHeader(key) },
      body: { handle },
      ...(middleware ? { middleware } : {}),
    }),
  );
}
