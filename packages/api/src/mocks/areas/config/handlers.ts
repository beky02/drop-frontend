import type { HttpHandler } from "msw";
import { serve } from "../../respond";
import type { HandlerKit } from "../kit";
import { defaultConfig } from "./fixtures";
import type { OPERATIONS } from "./operations";

export function createHandlers({ ctx, http }: HandlerKit) {
  return {
    "GET /config": http.get("/config", (info) =>
      serve(ctx, "GET /config", info, () => info.response(200).json(defaultConfig())),
    ),
  } satisfies Record<keyof typeof OPERATIONS, HttpHandler>;
}
