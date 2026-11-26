// The wallet: balance, ledger and telebirr top-ups.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "GET /wallet": {
    alias: "wallet",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"] },
  },
  "GET /wallet/ledger": {
    alias: "ledger",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"], 422: ["VALIDATION"] },
  },
  "POST /wallet/topups": {
    alias: "topup",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      // 0.7.0–0.9.0, in the contract's order.
      409: ["FLAG_OFF", "EXCLUDED", "ON_BREAK", "TOPUP_CLOSED_FINAL_PHASE", "BALANCE_CAP"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      // telebirr unreachable or refused (502), briefly busy (503): neither moved money; retry with the same key.
      502: ["INTERNAL"],
      503: ["INTERNAL"],
    },
  },
  "GET /wallet/topups/{orderId}": {
    alias: "topupStatus",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      422: ["VALIDATION"],
    },
  },
} as const satisfies AreaOperations;
