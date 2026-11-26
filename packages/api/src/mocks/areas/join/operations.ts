// Joining a drop, leaving it, and the user's own state in it. Split from `drops` (the lists, the detail, the result)
// so joining and reading drops can be owned apart.
import type { AreaOperations } from "../../operations";

// Where the contract lists the codes (join's 409s), they are copied from its description.
export const OPERATIONS = {
  "POST /drops/{dropId}/registrations": {
    alias: "join",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      404: ["NOT_FOUND"],
      409: [
        "JOIN_CLOSED",
        "INSUFFICIENT_FUNDS",
        "LIMIT_REACHED_DAILY",
        "LIMIT_REACHED_MONTHLY",
        "ON_BREAK",
        "EXCLUDED",
        "FLAG_OFF",
      ],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "DELETE /drops/{dropId}/registrations": {
    alias: "leave",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      404: ["NOT_FOUND"],
      409: ["JOIN_CLOSED", "CANNOT_LEAVE_PAID"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "GET /drops/{dropId}/me": {
    alias: "myDrop",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      422: ["VALIDATION"],
    },
  },
} as const satisfies AreaOperations;
