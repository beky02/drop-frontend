// The user-facing operations the mocks answer (everything in the contract but /admin and /webhooks), each with
// a short alias for scenario names and the error answers the contract declares for it. The types come from the
// generated `paths`: a new operation, or a new error status on one, fails typecheck until it is listed here.
import type { ErrorCode } from "../problem";
import type { paths } from "../schema";

type Method = "get" | "put" | "post" | "delete" | "patch";

type OperationsOf<P extends keyof paths> = {
  [M in Method]: [NonNullable<paths[P][M]>] extends [never]
    ? never
    : `${Uppercase<M>} ${P & string}`;
}[Method];

/** Every operation in the contract, as `"POST /drops/{dropId}/bids"`. */
export type Operation = { [P in keyof paths]: OperationsOf<P> }[keyof paths];

/** The operations the mini-app calls (not the back office, not telebirr's webhooks). */
export type UserOperation = Exclude<
  Operation,
  `${string} /admin${string}` | `${string} /webhooks/${string}`
>;

type MethodOf<Op> = Op extends `${infer M} ${string}` ? Lowercase<M> & Method : never;
export type PathOf<Op> = Op extends `${string} ${infer P}` ? P & keyof paths : never;

/** The contract's definition of an operation: parameters, request body and responses. */
export type OperationDef<Op extends Operation> = NonNullable<paths[PathOf<Op>][MethodOf<Op>]>;

/** The statuses in a responses map that aren't a success (anything but 2xx). */
export type ErrorStatusOf<Responses> = Exclude<keyof Responses, 200 | 201 | 202 | 203 | 204 | 206>;

/** The HTTP statuses an operation declares for a failure (4xx/5xx). */
export type ErrorStatus<Op extends Operation> = ErrorStatusOf<OperationDef<Op>["responses"]>;

/** The operations whose contract requires an Idempotency-Key (every state-changing user action). */
export type WriteOperation = {
  [Op in UserOperation]: OperationDef<Op>["parameters"] extends {
    header: { "Idempotency-Key": string };
  }
    ? Op
    : never;
}[UserOperation];

type OperationTable = {
  [Op in UserOperation]: {
    /** Scenario names are `<alias>:<CODE>`, e.g. `bid:TOO_LATE`. */
    alias: string;
    /** For each error status the contract declares: the codes the mocks can answer with it. None → `{}`. */
    errors: [ErrorStatus<Op>] extends [never]
      ? Record<string, never>
      : { [S in ErrorStatus<Op>]: readonly ErrorCode[] };
  };
};

// Where the contract lists the codes (join and bid 409s), they are copied from its description. Where it
// declares a bare Problem, the code is the one its name implies (contract request 002) — any other code on
// those answers is undocumented.
export const OPERATIONS = {
  "POST /auth/telebirr": {
    alias: "auth",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["AGE_RESTRICTED", "FORBIDDEN"],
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
  "GET /me": { alias: "me", errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"] } },
  "POST /me/consent": {
    alias: "consent",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "PATCH /me/preferences": {
    alias: "preferences",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "PUT /me/limits": {
    alias: "limits",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "POST /me/break": {
    alias: "break",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "GET /drops": {
    alias: "drops",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"], 422: ["VALIDATION"] },
  },
  "GET /drops/{dropId}": {
    alias: "drop",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      422: ["VALIDATION"],
    },
  },
  "POST /drops/{dropId}/registrations": {
    alias: "join",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      404: ["NOT_FOUND"],
      409: [
        "JOIN_CLOSED",
        "INSUFFICIENT_FUNDS",
        "LIMIT_REACHED_DAILY",
        "LIMIT_REACHED_MONTHLY",
        "ON_BREAK",
        "EXCLUDED",
        "FLAG_OFF",
      ],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "DELETE /drops/{dropId}/registrations": {
    alias: "leave",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      404: ["NOT_FOUND"],
      409: ["JOIN_CLOSED", "CANNOT_LEAVE_PAID"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
    },
  },
  "GET /drops/{dropId}/me": {
    alias: "myDrop",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      422: ["VALIDATION"],
    },
  },
  "POST /drops/{dropId}/bids": {
    alias: "bid",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      404: ["NOT_FOUND"],
      // The contract's decision order (0.4.0); FLAG_OFF is checked before all of them.
      409: [
        "NOT_LIVE",
        "TOO_LATE",
        "ALREADY_LEADING",
        "NOT_REGISTERED",
        "NO_BIDS_LEFT",
        "FEE_CHANGED",
        "EXCLUDED",
        "ON_BREAK",
        "INSUFFICIENT_FUNDS",
        "LIMIT_REACHED_DAILY",
        "LIMIT_REACHED_MONTHLY",
        "FLAG_OFF",
      ],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  // 0.12.0 declared the errors of the bid log, the result, support cases and the public reads.
  "GET /drops/{dropId}/bids": {
    alias: "bidLog",
    errors: { 404: ["NOT_FOUND"], 422: ["VALIDATION"], 503: ["INTERNAL"] },
  },
  "GET /drops/{dropId}/result": {
    alias: "result",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      409: ["INVALID_STATE"],
      422: ["VALIDATION"],
    },
  },
  "GET /drops/{dropId}/share": {
    alias: "share",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      404: ["NOT_FOUND"],
      422: ["VALIDATION"],
    },
  },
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
  // 0.11.0: 403 for everyone but the winner (no award, unknown id or suspended account alike).
  "GET /awards/{dropId}": {
    alias: "award",
    errors: { 401: ["UNAUTHENTICATED"], 403: ["FORBIDDEN"], 422: ["VALIDATION"] },
  },
  "POST /awards/{dropId}/claim": {
    alias: "claim",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      409: ["INVALID_STATE"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  "POST /awards/{dropId}/callback": {
    alias: "callback",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      409: ["INVALID_STATE"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  "POST /support/cases": {
    alias: "support",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["CONSENT_REQUIRED", "FORBIDDEN"],
      422: ["VALIDATION"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  "POST /live/ticket": {
    alias: "liveTicket",
    errors: {
      401: ["UNAUTHENTICATED"],
      403: ["FORBIDDEN"],
      429: ["RATE_LIMITED"],
      503: ["INTERNAL"],
    },
  },
  "GET /public/drops/{dropId}/log.csv": {
    alias: "logCsv",
    errors: { 404: ["NOT_FOUND"], 422: ["VALIDATION"], 503: ["INTERNAL"] },
  },
  "GET /public/hash/daily/{date}": {
    alias: "dailyHash",
    errors: { 404: ["NOT_FOUND"], 422: ["VALIDATION"] },
  },
} as const satisfies OperationTable;

export const USER_OPERATIONS = Object.keys(OPERATIONS) as UserOperation[];

export type Alias = (typeof OPERATIONS)[UserOperation]["alias"];

/** `"GET /drops/{dropId}"` → `["GET", "/drops/{dropId}"]`. */
export function splitOperation(op: UserOperation): [method: Uppercase<Method>, path: string] {
  const [method, path] = op.split(" ") as [Uppercase<Method>, string];
  return [method, path];
}
