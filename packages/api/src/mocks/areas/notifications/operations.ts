// The user's notifications inbox (`/me/notifications`, 0.13.0, B22; F32a): the sample's notices and their read marks.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "GET /me/notifications": {
    alias: "notifications",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"], 422: ["VALIDATION"] },
  },
  "POST /me/notifications/read": {
    alias: "notificationsRead",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
} as const satisfies AreaOperations;
