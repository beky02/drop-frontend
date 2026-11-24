// @drop/api — the typed DROP API client (F01b). Query hooks arrive with their feature tasks; the MSW mocks are
// the separate `@drop/api/mocks*` entries (F01c, F01d), never imported from here. See README.md.
export { createApiClient, type ApiClient, type ApiClientOptions } from "./client";
export { MOCK_BASE_URL } from "./constants";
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
  toProblem,
  unwrap,
  type AnswerCode,
  type ApiProblem,
  type CodedProblem,
  type ErrorCode,
} from "./problem";
export {
  BID_LOG_PAGE,
  DROPS_STALE_MS,
  awardQuery,
  bidLogQuery,
  dailyRootQuery,
  dropMeQuery,
  dropQuery,
  dropsQuery,
  isUserScopedKey,
  meQuery,
  queryKeys,
  resultQuery,
  shareQuery,
  walletQuery,
  type DailyRoot,
  type DropsTab,
} from "./queries";
export { queryClientConfig } from "./query-client";
export {
  RATE_LIMIT_MAX_WAIT_S,
  isOutcomeUnknown,
  rateLimitDelayMs,
  shouldRetryMutation,
  shouldRetryQuery,
  shouldRetryRateLimited,
} from "./retry";
export type { components, operations, paths } from "./schema";

import type { components } from "./schema";
/** Contract schemas by name: `Schemas["DropDetail"]`. */
export type Schemas = components["schemas"];
