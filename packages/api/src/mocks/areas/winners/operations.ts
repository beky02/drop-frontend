// The public winners list (`GET /winners`, 0.13.0, B23): the sample's awarded drops (F26a); F31 adds paging.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  "GET /winners": {
    alias: "winners",
    errors: { 422: ["VALIDATION"], 429: ["RATE_LIMITED"], 503: ["INTERNAL"] },
  },
} as const satisfies AreaOperations;
