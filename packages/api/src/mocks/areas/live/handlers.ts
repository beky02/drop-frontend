import type { HttpHandler } from "msw";
import { isSignedIn, problemResponse, serve } from "../../respond";
import type { HandlerKit } from "../kit";
import { SEC } from "../sample";
import type { OPERATIONS } from "./operations";

export function createHandlers({ ctx, http, db, at }: HandlerKit) {
  return {
    "POST /live/ticket": http.post("/live/ticket", (info) =>
      serve(ctx, "POST /live/ticket", info, () =>
        // 0.13.0 (B21): no spectators, so no ticket without a session.
        isSignedIn(info.request)
          ? info.response(200).json({
              ticket: `mock-ticket-${++db().counters.ticket}`,
              url: ctx.liveUrl,
              expiresAt: at(60 * SEC),
            })
          : problemResponse(401, "UNAUTHENTICATED"),
      ),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
