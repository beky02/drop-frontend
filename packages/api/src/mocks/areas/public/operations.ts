// The public fairness reads: a drop's bid log as CSV and a day's published root.
import type { AreaOperations } from "../../operations";

// 0.12.0 declared their errors.
export const OPERATIONS = {
  "GET /public/drops/{dropId}/log.csv": {
    alias: "logCsv",
    errors: { 404: ["NOT_FOUND"], 422: ["VALIDATION"], 503: ["INTERNAL"] },
  },
  "GET /public/hash/daily/{date}": {
    alias: "dailyHash",
    errors: { 404: ["NOT_FOUND"], 422: ["VALIDATION"] },
  },
} as const satisfies AreaOperations;
