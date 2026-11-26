import type { Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "GET /winners": (c) => c.GET("/winners"),
} satisfies Record<keyof typeof OPERATIONS, Send>;
