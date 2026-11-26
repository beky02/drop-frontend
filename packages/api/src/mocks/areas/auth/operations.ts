// Sign-in: telebirr's auth code for a session, and its refresh (0.13.x adds the phone login and sign-up here).
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "POST /auth/telebirr": {
    alias: "auth",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["AGE_RESTRICTED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      502: ["INTERNAL"],
      503: ["INTERNAL"],
    },
  },
  "POST /auth/refresh": {
    alias: "refresh",
    errors: {
      401: ["UNAUTHENTICATED"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
} as const satisfies AreaOperations;
