import type { HttpHandler } from "msw";
import { serve } from "../../respond";
import type { HandlerKit } from "../kit";
import { SEC } from "../sample";
import type { OPERATIONS } from "./operations";

export function createHandlers({ ctx, http, db, at }: HandlerKit) {
  return {
    "POST /live/ticket": http.post("/live/ticket", (info) =>
      serve(ctx, "POST /live/ticket", info, () =>
        info.response(200).json({
          ticket: `mock-ticket-${++db().counters.ticket}`,
          url: ctx.liveUrl,
          expiresAt: at(60 * SEC),
        }),
      ),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
