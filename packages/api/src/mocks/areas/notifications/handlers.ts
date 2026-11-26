import type { HttpHandler } from "msw";
import { serve } from "../../respond";
import type { HandlerKit } from "../kit";
import type { OPERATIONS } from "./operations";

export function createHandlers({ ctx, http }: HandlerKit) {
  return {
    "GET /me/notifications": http.get("/me/notifications", (info) =>
      serve(ctx, "GET /me/notifications", info, () =>
        info.response(200).json({ items: [], nextCursor: null, unreadCount: 0 }),
      ),
    ),
    "POST /me/notifications/read": http.post("/me/notifications/read", (info) =>
      serve(ctx, "POST /me/notifications/read", info, () => info.response(204).empty()),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
