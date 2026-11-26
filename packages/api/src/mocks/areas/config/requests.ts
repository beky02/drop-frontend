import type { Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "GET /config": (c) => c.GET("/config"),
} satisfies Record<keyof typeof OPERATIONS, Send>;
