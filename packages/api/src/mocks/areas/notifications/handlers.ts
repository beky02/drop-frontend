import type { HttpHandler } from "msw";
import type { components } from "../../../schema";
import { problemResponse, serve } from "../../respond";
import type { HandlerKit } from "../kit";
import type { OPERATIONS } from "./operations";
import { unreadCount } from "./store";

type S = components["schemas"];

/** The contract's page (`maxItems: 50`). */
export const NOTIFICATIONS_PAGE = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The mock's cursor: the next page's offset (the contract's is opaque, at most 200 characters). */
const CURSOR = /^o([1-9][0-9]{0,5})$/;

const newestFirst = (a: S["Notification"], b: S["Notification"]) =>
  Date.parse(b.createdAt) - Date.parse(a.createdAt) || b.id.localeCompare(a.id);

/** `POST /me/notifications/read`'s body, exactly one of the contract's two shapes; else null (422). */
function readBody(body: unknown): { ids: string[] } | { upTo: string } | null {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  const fields = Object.keys(body).sort().join(",");
  const value = body as Record<string, unknown>;
  if (fields === "ids") {
    const { ids } = value;
    const ok =
      Array.isArray(ids) &&
      ids.length >= 1 &&
      ids.length <= 100 &&
      new Set(ids).size === ids.length &&
      ids.every((each) => typeof each === "string" && UUID.test(each));
    return ok ? { ids: ids as string[] } : null;
  }
  if (fields === "all,upTo") {
    const { all, upTo } = value;
    return all === true && typeof upTo === "string" && UUID.test(upTo) ? { upTo } : null;
  }
  return null;
}

export function createHandlers({ ctx, http, db, now }: HandlerKit) {
  return {
    "GET /me/notifications": http.get("/me/notifications", (info) =>
      serve(ctx, "GET /me/notifications", info, () => {
        const query = new URL(info.request.url).searchParams;
        const cursor = query.get("cursor");
        const match = cursor === null ? null : CURSOR.exec(cursor);
        if (cursor !== null && !match) return problemResponse(422, "VALIDATION");
        const offset = match ? Number(match[1]) : 0;
        const onlyUnread = query.get("unread") === "true";
        const rows = [...db().notifications]
          .filter((notice) => !onlyUnread || notice.readAt === null)
          .sort(newestFirst);
        const items = rows.slice(offset, offset + NOTIFICATIONS_PAGE);
        const next = offset + NOTIFICATIONS_PAGE;
        return info.response(200).json({
          items,
          nextCursor: next < rows.length ? `o${next}` : null,
          unreadCount: unreadCount(db()),
        });
      }),
    ),
    "POST /me/notifications/read": http.post("/me/notifications/read", (info) =>
      serve(ctx, "POST /me/notifications/read", info, async () => {
        const body = readBody(await info.request.json().catch(() => null));
        if (!body) return problemResponse(422, "VALIDATION");
        const readAt = now().toISOString();
        const notices = db().notifications;
        if ("ids" in body) {
          // Unknown or someone else's ids are ignored (the contract).
          const ids = new Set(body.ids);
          for (const notice of notices)
            if (ids.has(notice.id) && notice.readAt === null) notice.readAt = readAt;
        } else {
          // Every notice at or before `upTo`'s `createdAt`: one that arrived or changed since stays unread.
          const upTo = notices.find((notice) => notice.id === body.upTo);
          if (upTo) {
            const until = Date.parse(upTo.createdAt);
            for (const notice of notices)
              if (notice.readAt === null && Date.parse(notice.createdAt) <= until)
                notice.readAt = readAt;
          }
        }
        return info.response(204).empty();
      }),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
