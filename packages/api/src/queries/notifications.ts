// The `notifications` area's reads (`/me/notifications…`, contract 0.13.0, B22; F32a): the inbox and its read marks.
import { infiniteQueryOptions } from "@tanstack/react-query";
import type { Middleware } from "openapi-fetch";
import type { ApiClient } from "../client";
import { idempotencyHeader, type IdempotencyKey } from "../idempotency";
import { unwrap } from "../problem";
import type { QueryPart } from "./keys";

/** H3's tabs: every notice, or the unread ones (`?unread=true`). */
export type NotificationsTab = "all" | "unread";

const keys = {
  /** Both tabs: invalidate it after a read call (the list and its unread dots come from the server, rule 2). */
  notificationsRoot: ["notifications"] as const,
  /** `GET /me/notifications?unread=&cursor=`: one tab's pages. */
  notifications: (tab: NotificationsTab) => ["notifications", tab] as const,
};

/** `notifications`'s part of `queryKeys` (keys.ts composes it; features read `queryKeys`). */
export const notificationsPart = { keys, spectatorRoots: [] } satisfies QueryPart;

/**
 * The inbox's lifetime (F57b: 2 min): a read call invalidates it, and the bell's unread count changing marks it stale
 * (`useShellAccount`).
 */
export const NOTIFICATIONS_STALE_MS = 2 * 60_000;

/**
 * H3's pages (`GET /me/notifications`, B22): newest first, 50 a page, the next one from the last page's `nextCursor`
 * with the same tab, until it is null. `unread=true` only on the Unread tab. Each page carries the `unreadCount`.
 */
export function notificationsPagesQuery(api: ApiClient, tab: NotificationsTab) {
  return infiniteQueryOptions({
    queryKey: keys.notifications(tab),
    staleTime: NOTIFICATIONS_STALE_MS,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      unwrap(
        api.GET("/me/notifications", {
          params: {
            query: {
              ...(tab === "unread" ? { unread: true } : {}),
              ...(pageParam === null ? {} : { cursor: pageParam }),
            },
          },
          signal,
        }),
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });
}

/** `POST /me/notifications/read`'s body: those ids, or every notice up to the newest one the player has seen. */
export type MarkReadBody = { ids: string[] } | { all: true; upTo: string };

/**
 * `POST /me/notifications/read` (B22): one `Idempotency-Key` per tap, reused on its retries (a retry changes nothing
 * more). 204: the caller invalidates the inbox and `/me` (its `unreadNotifications`, the bell), never patches them.
 */
export function markNotificationsRead(
  api: ApiClient,
  { key, body, middleware }: { key: IdempotencyKey; body: MarkReadBody; middleware?: Middleware[] },
) {
  return unwrap(
    api.POST("/me/notifications/read", {
      params: { header: idempotencyHeader(key) },
      body,
      ...(middleware ? { middleware } : {}),
    }),
  );
}
