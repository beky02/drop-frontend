import type { HttpHandler } from "msw";
import { serve } from "../../respond";
import type { HandlerKit } from "../kit";
import type { OPERATIONS } from "./operations";

export function createHandlers({ ctx, http, db }: HandlerKit) {
  return {
    // Public: the Authorization header is ignored (0.13.1). The mock's state, so a flipped flag is what the app reads.
    "GET /config": http.get("/config", (info) =>
      serve(ctx, "GET /config", info, () => info.response(200).json(db().config)),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
