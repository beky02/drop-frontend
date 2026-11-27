// Sign-in: telebirr's auth code for a session, and its refresh (0.13.x adds the phone login and sign-up here).
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "POST /auth/telebirr": {
    alias: "auth",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["AGE_RESTRICTED", "FORBIDDEN"],
      // 0.13.3: a login route that isn't served here (telebirr outside phase 2) answers 404.
      404: ["NOT_FOUND"],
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
  // 0.13.0, the phone login (B16): stateless defaults here; F33 makes them stateful.
  "POST /auth/otp/request": {
    alias: "otpRequest",
    errors: {
      // 0.13.3: 404 while phone login isn't served (`flags.otpLogin` false).
      404: ["NOT_FOUND"],
      409: ["CHANNEL_UNAVAILABLE"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED", "OTP_LOCKED"],
      503: ["INTERNAL"],
    },
  },
  "POST /auth/otp/verify": {
    alias: "otpVerify",
    errors: {
      400: ["INVALID_CODE", "CODE_EXPIRED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      422: ["VALIDATION"],
      429: ["OTP_LOCKED", "RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  "POST /auth/signup": {
    alias: "signup",
    errors: {
      400: ["SIGNUP_TOKEN_INVALID"],
      404: ["NOT_FOUND"],
      409: ["HANDLE_TAKEN", "FLAG_OFF"],
      422: ["HANDLE_INVALID", "VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  "POST /auth/logout": {
    alias: "logout",
    errors: { 422: ["VALIDATION"], 429: ["RATE_LIMITED"], 503: ["INTERNAL"] },
  },
  // 0.13.0 (B16): the handle, checked and suggested at sign-up (a Signup-Token or a session).
  "GET /handles/check": {
    alias: "handleCheck",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "GET /handles/suggest": {
    alias: "handleSuggest",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"], 429: ["RATE_LIMITED"] },
  },
} as const satisfies AreaOperations;
