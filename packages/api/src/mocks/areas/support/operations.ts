// The user's support cases.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "POST /support/cases": {
    alias: "support",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
} as const satisfies AreaOperations;
