// Bidding in a live drop, and the drop's public bid log.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "POST /drops/{dropId}/bids": {
    alias: "bid",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      404: ["NOT_FOUND"],
      // The contract's decision order (0.4.0); FLAG_OFF is checked before all of them.
      409: [
        "NOT_LIVE",
        "TOO_LATE",
        "ALREADY_LEADING",
        "NOT_REGISTERED",
        "NO_BIDS_LEFT",
        "FEE_CHANGED",
        "EXCLUDED",
        "ON_BREAK",
        "INSUFFICIENT_FUNDS",
        "LIMIT_REACHED_DAILY",
        "LIMIT_REACHED_MONTHLY",
        "FLAG_OFF",
      ],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  // 0.12.0 declared the bid log's errors; 0.13.0 (B21): 401 and 403 NOT_REGISTERED while LIVE or PAUSED, 0.12.2: 429.
  "GET /drops/{dropId}/bids": {
    alias: "bidLog",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["NOT_REGISTERED", "FORBIDDEN"],
      404: ["NOT_FOUND"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
} as const satisfies AreaOperations;
