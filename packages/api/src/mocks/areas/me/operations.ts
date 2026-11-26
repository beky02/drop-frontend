// The user's own record: profile, consent, preferences, limits and breaks.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "GET /me": { alias: "me", errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"] } },
  "POST /me/consent": {
    alias: "consent",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "PATCH /me/preferences": {
    alias: "preferences",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "PUT /me/limits": {
    alias: "limits",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "POST /me/break": {
    alias: "break",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
} as const satisfies AreaOperations;
