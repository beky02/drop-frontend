// The ticket that opens the live socket.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "POST /live/ticket": {
    alias: "liveTicket",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
} as const satisfies AreaOperations;
