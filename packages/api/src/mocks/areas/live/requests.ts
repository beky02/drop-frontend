import type { Send } from "../request-kit";
import type { OPERATIONS } from "./operations";

export const REQUESTS = {
  "POST /live/ticket": (c) => c.POST("/live/ticket"),
} satisfies Record<keyof typeof OPERATIONS, Send>;
