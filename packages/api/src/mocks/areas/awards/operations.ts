// The winner's prize: the claim, the contact number and "call me again".
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  // 0.11.0: 403 for everyone but the winner (no award, unknown id or suspended account alike).
  "GET /awards/{dropId}": {
    alias: "award",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"], 422: ["VALIDATION"] },
  },
  "POST /awards/{dropId}/claim": {
    alias: "claim",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      409: ["INVALID_STATE"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  "POST /awards/{dropId}/callback": {
    alias: "callback",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      409: ["INVALID_STATE"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
} as const satisfies AreaOperations;
