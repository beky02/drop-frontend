import type { HttpHandler } from "msw";
import { serve } from "../../respond";
import type { HandlerKit } from "../kit";
import type { OPERATIONS } from "./operations";

export function createHandlers({ ctx, http }: HandlerKit) {
  return {
    "GET /winners": http.get("/winners", (info) =>
      serve(ctx, "GET /winners", info, () =>
        info.response(200).json({ items: [], nextCursor: null }),
      ),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
