// The public fairness reads: a drop's bid log as CSV and a day's published root.
import type { AreaOperations } from "../../operations";

// 0.12.0 declared their errors; 0.12.2 the ingress's 429; 0.13.0 (B21) the CSV's 409 until the drop ends.
export const OPERATIONS = {
  "GET /public/drops/{dropId}/log.csv": {
    alias: "logCsv",
    errors: {
      404: ["NOT_FOUND"],
      409: ["INVALID_STATE"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  "GET /public/hash/daily/{date}": {
    alias: "dailyHash",
    errors: { 404: ["NOT_FOUND"], 422: ["VALIDATION"], 429: ["RATE_LIMITED"] },
  },
} as const satisfies AreaOperations;
