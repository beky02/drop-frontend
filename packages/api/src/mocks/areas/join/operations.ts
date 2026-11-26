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
      // 0.13.0's order (B20): FLAG_OFF → JOIN_CLOSED → ON_BREAK / EXCLUDED → ENTRY_FEE_ACK_REQUIRED →
      // INSUFFICIENT_FUNDS → LIMIT_REACHED_*; ALREADY_JOINED and replays answer first.
      409: [
        "FLAG_OFF",
        "JOIN_CLOSED",
        "ON_BREAK",
        "EXCLUDED",
        "ENTRY_FEE_ACK_REQUIRED",
        "INSUFFICIENT_FUNDS",
        "LIMIT_REACHED_DAILY",
        "LIMIT_REACHED_MONTHLY",
        "ALREADY_JOINED",
      ],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      // A live join that finds the wallet busy: retry with the same key (0.13.0, request 020).
      503: ["INTERNAL"],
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
