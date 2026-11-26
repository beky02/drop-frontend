// The public winners list (`GET /winners`, 0.13.0, B23): an empty first page here; F31 fills it.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "GET /winners": { alias: "winners", errors: { 422: ["VALIDATION"], 429: ["RATE_LIMITED"] } },
} as const satisfies AreaOperations;
