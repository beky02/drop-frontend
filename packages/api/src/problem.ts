// Every API failure as one typed value that screens switch on (design-spec §6). Field names and types come
// from the generated contract, so a renamed field there fails typecheck here (F01b AC 2).
import type { components } from "./schema";

type Problem = components["schemas"]["Problem"];
export type ErrorCode = components["schemas"]["ErrorCode"];

// `satisfies` fails typecheck when the contract adds a code that isn't listed here, or drops one.
const CODES = {
  UNAUTHENTICATED: true,
  FORBIDDEN: true,
  NOT_FOUND: true,
  VALIDATION: true,
  RATE_LIMITED: true,
  FLAG_OFF: true,
  NOT_LIVE: true,
  TOO_LATE: true,
  NOT_REGISTERED: true,
  ALREADY_LEADING: true,
  NO_BIDS_LEFT: true,
  INSUFFICIENT_FUNDS: true,
  LIMIT_REACHED_DAILY: true,
  LIMIT_REACHED_MONTHLY: true,
  ON_BREAK: true,
  EXCLUDED: true,
  FEE_CHANGED: true,
  JOIN_CLOSED: true,
  ALREADY_JOINED: true,
  CANNOT_LEAVE_PAID: true,
  BALANCE_CAP: true,
  TOPUP_CLOSED_FINAL_PHASE: true,
  LADDER_INVALID: true,
  NEEDS_APPROVAL: true,
  CONSENT_REQUIRED: true,
  AGE_RESTRICTED: true,
  INVALID_STATE: true,
  INTERNAL: true,
  // 0.13.0 (every one marked until its task: B16, B20, B23).
  CHANNEL_UNAVAILABLE: true,
  OTP_LOCKED: true,
  INVALID_CODE: true,
  CODE_EXPIRED: true,
  SIGNUP_TOKEN_INVALID: true,
  HANDLE_TAKEN: true,
  HANDLE_INVALID: true,
  HANDLE_CHANGE_TOO_SOON: true,
  HANDLE_LOCKED_LIVE: true,
  ENTRY_FEE_ACK_REQUIRED: true,
  NAME_REQUIRED: true,
  NAME_LOCKED: true,
  // 0.13.44 (B34b): the vote's 409 and its 410.
  ALREADY_VOTED: true,
  POLL_CLOSED: true,
} as const satisfies Record<ErrorCode, true>;

/** Every contract error code, at runtime (the contract's order). */
export const ERROR_CODES = Object.keys(CODES) as ErrorCode[];
const isErrorCode = (value: string): value is ErrorCode => Object.hasOwn(CODES, value);

/**
 * Codes that are not an answer. `INTERNAL` (contract 0.1.1) is an unhandled server error, status 500: the
 * server may have committed the work before it failed, so it is not a definitive "no". toProblem() maps it to
 * UNKNOWN (`rawCode: "INTERNAL"`), like any other 5xx without a code — the generic error, a query retry, and
 * "Try again" with the same Idempotency-Key (CLAUDE.md rule 5). Screens never see it as a code.
 */
const NOT_ANSWERS = ["INTERNAL"] as const satisfies readonly ErrorCode[];
type NotAnswer = (typeof NOT_ANSWERS)[number];
const isNotAnswer = (code: ErrorCode): code is NotAnswer =>
  (NOT_ANSWERS as readonly ErrorCode[]).includes(code);

/** The codes a coded problem can carry: every contract code that is a definitive answer. */
export type AnswerCode = Exclude<ErrorCode, NotAnswer>;
export const ANSWER_CODES = ERROR_CODES.filter((code): code is AnswerCode => !isNotAnswer(code));

/** HANDLE_INVALID's `reason`: the handle rule it breaks (0.13.0; `GET /handles/check` answers the same ones). */
export const HANDLE_RULE_REASONS = [
  "TOO_SHORT",
  "TOO_LONG",
  "BAD_CHARACTERS",
  "MIXED_SCRIPTS",
  "NOT_ALLOWED",
] as const satisfies readonly NonNullable<Problem["reason"]>[];
export type HandleRuleReason = (typeof HANDLE_RULE_REASONS)[number];

/** The extra fields the contract defines, each on its own code only. Optional: the contract doesn't require them. */
type Extras = {
  INSUFFICIENT_FUNDS: { shortfallSantim?: Problem["shortfallSantim"] };
  TOO_LATE: { lateByMs?: Problem["lateByMs"] };
  ON_BREAK: { breakUntil?: Problem["breakUntil"] };
  /** When the next rename is allowed (0.13.8, "always present with it"). */
  HANDLE_CHANGE_TOO_SOON: { nextChangeAt?: Problem["nextChangeAt"] };
  /** The rule the handle breaks; another code's reason (a ladder's, a phone's) is never this one's. */
  HANDLE_INVALID: { reason?: HandleRuleReason };
  /** The answer's `Retry-After` header (0.4.0 `RateLimited`): whole seconds to wait before resending, at least 1. */
  RATE_LIMITED: { retryAfterS?: number };
  /** `PHONE_INVALID`: the `phone` (9–16 characters) isn't an Ethiopian mobile (0.13.0, F33's A2); no reason: the body. */
  VALIDATION: { reason?: "PHONE_INVALID" };
  /** Wrong codes left before the number locks (0.13.0, F33's A3). */
  INVALID_CODE: { triesLeft?: Problem["triesLeft"] };
  /** When the number unlocks, and the same wait as `Retry-After` (0.13.0, F33's A2/A3). */
  OTP_LOCKED: { lockedUntil?: Problem["lockedUntil"]; retryAfterS?: number };
};

/** A problem+json answer with a contract code. `status` is the HTTP status. */
export type CodedProblem = {
  [C in AnswerCode]: {
    code: C;
    status: number;
    title?: string;
    detail?: string;
  } & (C extends keyof Extras ? Extras[C] : unknown);
}[AnswerCode];

/**
 * NETWORK and UNKNOWN mean the outcome is unknown: the server may have done the work (isOutcomeUnknown).
 * Only a coded problem is a definitive "no".
 */
export type ApiProblem =
  | CodedProblem
  /** fetch got no usable answer: offline, DNS, timeout, a dropped connection (G3, or C10 in the live room). */
  | { code: "NETWORK" }
  /**
   * Live mode refused the request before sending it (F23): the real server hasn't built `key` yet (`task` builds it;
   * the contract's `x-implemented` marks). Nothing was sent, so nothing happened.
   */
  | { code: "NOT_AVAILABLE_YET"; key: string; task: string }
  /**
   * No contract code: an answer without one (a proxy's HTML page, a 5xx, `INTERNAL`, a code newer than our
   * contract; `status` and `rawCode` say which), or a failure inside the client itself (no `status`): getToken threw,
   * a 2xx body couldn't be read, a path param was refused.
   */
  | {
      code: "UNKNOWN";
      status?: number;
      rawCode?: string;
      /**
       * The busy answer's `Retry-After` (the contract: any operation may answer a problem+json 503 `INTERNAL` with it
       * when briefly busy; nothing was changed): whole seconds to wait before resending, at least 1. Only on that
       * answer, never on a gateway's 503.
       */
      retryAfterS?: number;
    };

/** What a query or mutation throws: TanStack Query sees this, screens read `.problem`; `cause` keeps the original. */
export class ApiError extends Error {
  readonly problem: ApiProblem;

  constructor(problem: ApiProblem, options?: { cause?: unknown }) {
    super("status" in problem ? `${problem.code} (${problem.status})` : problem.code, options);
    this.name = "ApiError";
    this.problem = problem;
  }
}

const text = (value: unknown) => (typeof value === "string" ? value : undefined);
/**
 * Santim and milliseconds are integers (CLAUDE.md rule 3), and a shortfall or a lateness is never negative;
 * anything else is dropped (the screen then shows its line without the number).
 */
const count = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
/** RFC 3339 date-time (the contract's `format: date-time`); other strings parse differently per WebView engine. */
const RFC3339 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/i;
/** `Retry-After` as the contract sends it: whole seconds, at least 1 (an HTTP date or anything else is dropped). */
const retryAfter = (value: string | null) =>
  value !== null && /^[1-9]\d{0,5}$/.test(value.trim()) ? Number(value.trim()) : undefined;
const handleReason = (value: unknown) =>
  (HANDLE_RULE_REASONS as readonly unknown[]).includes(value)
    ? (value as HandleRuleReason)
    : undefined;
const dateTime = (value: unknown) =>
  typeof value === "string" && RFC3339.test(value) && !Number.isNaN(Date.parse(value))
    ? value
    : undefined;

/**
 * Maps a failure to an ApiProblem.
 * - `toProblem(error, response)`: openapi-fetch's parsed error body and the non-2xx response.
 * - `toProblem(thrown)`: an ApiError → its problem (the client's fetch throws NETWORK ones); anything else
 *   was thrown inside the client, not by the network → UNKNOWN.
 */
export function toProblem(error: unknown, response?: Response): ApiProblem {
  if (error instanceof ApiError) return error.problem;
  if (!response) return { code: "UNKNOWN" };

  const status = response.status;
  const body: Partial<Record<keyof Problem, unknown>> =
    typeof error === "object" && error !== null ? error : {};
  const code = body.code;
  /**
   * No contract code. The contract's busy answer (problem+json 503 `INTERNAL`: nothing was changed) still says when
   * to come back; a gateway's 503 without a problem body, or a code we don't know, never does (it may have acted).
   */
  const unknown = (rawCode?: string): ApiProblem => {
    const retryAfterS =
      status === 503 && rawCode === "INTERNAL"
        ? retryAfter(response.headers.get("Retry-After"))
        : undefined;
    return {
      code: "UNKNOWN",
      status,
      ...(rawCode === undefined ? {} : { rawCode }),
      ...(retryAfterS === undefined ? {} : { retryAfterS }),
    };
  };
  if (typeof code !== "string") return unknown();
  if (!isErrorCode(code) || isNotAnswer(code)) return unknown(code);

  const common = { status, title: text(body.title), detail: text(body.detail) };
  const problem: CodedProblem =
    code === "INSUFFICIENT_FUNDS"
      ? { ...common, code, shortfallSantim: count(body.shortfallSantim) }
      : code === "TOO_LATE"
        ? { ...common, code, lateByMs: count(body.lateByMs) }
        : code === "ON_BREAK"
          ? { ...common, code, breakUntil: dateTime(body.breakUntil) }
          : code === "RATE_LIMITED"
            ? { ...common, code, retryAfterS: retryAfter(response.headers.get("Retry-After")) }
            : code === "HANDLE_CHANGE_TOO_SOON"
              ? { ...common, code, nextChangeAt: dateTime(body.nextChangeAt) }
              : code === "HANDLE_INVALID"
                ? { ...common, code, reason: handleReason(body.reason) }
                : code === "VALIDATION"
                  ? {
                      ...common,
                      code,
                      reason:
                        body.reason === "PHONE_INVALID" ? ("PHONE_INVALID" as const) : undefined,
                    }
                  : code === "INVALID_CODE"
                    ? { ...common, code, triesLeft: count(body.triesLeft) }
                    : code === "OTP_LOCKED"
                      ? {
                          ...common,
                          code,
                          lockedUntil: dateTime(body.lockedUntil),
                          retryAfterS: retryAfter(response.headers.get("Retry-After")),
                        }
                      : // More than 25 codes: TypeScript no longer checks a union `code` against each member (0.13.0 has 39).
                        ({ ...common, code } as CodedProblem);
  // Drop absent optional fields so a problem compares equal to its plain form.
  return Object.fromEntries(
    Object.entries(problem).filter(([, value]) => value !== undefined),
  ) as CodedProblem;
}

type Result = { data?: unknown; error?: unknown; response: Response };

/**
 * An openapi-fetch call's data, or a thrown ApiError: `await unwrap(api.GET("/me"))`. Use it in every
 * queryFn and mutationFn so TanStack Query sees an ApiError.
 */
export async function unwrap<R extends Result>(request: Promise<R>): Promise<Data<R>> {
  let result: R;
  try {
    result = await request;
  } catch (error) {
    if (error instanceof ApiError) throw error; // NETWORK from the client's fetch
    throw new ApiError({ code: "UNKNOWN" }, { cause: error }); // getToken, an unreadable 2xx body…
  }
  if (result.response.ok) return result.data as Data<R>;
  throw new ApiError(toProblem(result.error, result.response));
}

/** The success member's data (openapi-fetch: `{ data; error?: never } | { data?: never; error }`). */
type Data<R> = R extends { data?: never; error: unknown }
  ? never
  : R extends { data?: infer D }
    ? D
    : never;
