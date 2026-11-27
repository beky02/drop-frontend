// The app's remote config (`GET /config`, 0.13.1): a default answer here; F25 fills it.
import type { AreaOperations } from "../../operations";

export const OPERATIONS = {
  // Public, no error status declared (a 304 with If-None-Match is the browser cache's).
  "GET /config": { alias: "config", errors: {} },
} as const satisfies AreaOperations;
