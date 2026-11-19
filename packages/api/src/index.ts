// @drop/api — the typed DROP API client (F01b). Query hooks arrive with their feature tasks; the MSW mocks
// with F01c. See README.md.
export { createApiClient, type ApiClient, type ApiClientOptions } from "./client";
export {
  idempotencyHeader,
  isIdempotencyKey,
  newIdempotencyKey,
  type IdempotencyKey,
} from "./idempotency";
export {
  ApiError,
  ERROR_CODES,
  toProblem,
  unwrap,
  type ApiProblem,
  type CodedProblem,
  type ErrorCode,
} from "./problem";
export { queryClientConfig } from "./query-client";
export { isOutcomeUnknown, shouldRetryMutation, shouldRetryQuery } from "./retry";
export type { components, operations, paths } from "./schema";

import type { components } from "./schema";
/** Contract schemas by name: `Schemas["DropDetail"]`. */
export type Schemas = components["schemas"];
