// @drop/api — the typed DROP API client (F01b) and the query options by area (F22b); the MSW mocks are
// the separate `@drop/api/mocks*` entries (F01c, F01d), never imported from here. See README.md.
export { createApiClient, type ApiClient, type ApiClientOptions } from "./client";
export { MOCK_BASE_URL } from "./constants";
export { isImplemented, taskOf, type MarkKind } from "./implemented";
export {
  idempotencyHeader,
  isIdempotencyKey,
  newIdempotencyKey,
  type IdempotencyKey,
} from "./idempotency";
export {
  ANSWER_CODES,
  ApiError,
  ERROR_CODES,
  HANDLE_RULE_REASONS,
  toProblem,
  unwrap,
  type AnswerCode,
  type ApiProblem,
  type CodedProblem,
  type ErrorCode,
  type HandleRuleReason,
} from "./problem";
// Every query, by area (queries/<area>.ts, F22b): re-exported whole, so a new query needs no edit here.
export * from "./queries";
export { DEFAULT_STALE_MS, queryClientConfig, readOnMountWhenMarked } from "./query-client";
export {
  RATE_LIMIT_MAX_WAIT_S,
  isOutcomeUnknown,
  busyDelayMs,
  keyedWriteResendDelayMs,
  resendAfterWait,
  resendKeyedWrite,
  rateLimitDelayMs,
  shouldRetryMutation,
  shouldRetryQuery,
  shouldRetryRateLimited,
} from "./retry";
export type { components, operations, paths } from "./schema";
export {
  onSharedServerTime,
  resetSharedServerTime,
  type ServerTimeSample,
} from "./server-time";

import type { components } from "./schema";
/** Contract schemas by name: `Schemas["DropDetail"]`. */
export type Schemas = components["schemas"];
