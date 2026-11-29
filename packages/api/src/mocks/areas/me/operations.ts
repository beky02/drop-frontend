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
      // 0.13.22 (B21e): KeyBusy, a same-key repeat while the first still runs (Retry-After: 1).
      503: ["INTERNAL"],
    },
  },
  "PATCH /me/preferences": {
    alias: "preferences",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      // 0.13.22 (B21e): KeyBusy, a same-key repeat while the first still runs (Retry-After: 1).
      503: ["INTERNAL"],
    },
  },
  "PUT /me/limits": {
    alias: "limits",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      // 0.13.0 (B20): safer play off.
      409: ["FLAG_OFF"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      // 0.13.22 (B21e): KeyBusy, a same-key repeat while the first still runs (Retry-After: 1).
      503: ["INTERNAL"],
    },
  },
  "POST /me/break": {
    alias: "break",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      // 0.13.0 (B20): safer play off.
      409: ["FLAG_OFF"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      // 0.13.22 (B21e): KeyBusy, a same-key repeat while the first still runs (Retry-After: 1).
      503: ["INTERNAL"],
    },
  },
  // 0.13.0 (B16): the handle, changed from Me once per 30 days.
  "PATCH /me/handle": {
    alias: "handle",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      409: ["HANDLE_TAKEN", "HANDLE_CHANGE_TOO_SOON", "HANDLE_LOCKED_LIVE"],
      422: ["HANDLE_INVALID", "VALIDATION"],
      429: ["RATE_LIMITED"],
      // 0.13.8 (B16e): you joined a drop while the rename ran, or the account was busy; nothing changed.
      503: ["INTERNAL"],
    },
  },
  // 0.13.0 (B22): My drops, Active / Finished. An empty page here; F30 fills it.
  "GET /me/drops": {
    alias: "myDrops",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"], 422: ["VALIDATION"] },
  },
} as const satisfies AreaOperations;
