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
  INSUFFICIENT_REFUNDABLE: true,
  LADDER_INVALID: true,
  NEEDS_APPROVAL: true,
  CONSENT_REQUIRED: true,
} as const satisfies Record<ErrorCode, true>;

/** Every contract error code, at runtime. */
export const ERROR_CODES = Object.keys(CODES) as ErrorCode[];
const isErrorCode = (value: string): value is ErrorCode => Object.hasOwn(CODES, value);

/** The extra fields the contract defines, each on its own code only. Optional: the contract doesn't require them. */
type Extras = {
  INSUFFICIENT_FUNDS: { shortfallSantim?: Problem["shortfallSantim"] };
  TOO_LATE: { lateByMs?: Problem["lateByMs"] };
  ON_BREAK: { breakUntil?: Problem["breakUntil"] };
};

/** A problem+json answer with a contract code. `status` is the HTTP status. */
export type CodedProblem = {
  [C in ErrorCode]: {
    code: C;
    status: number;
    title?: string;
    detail?: string;
  } & (C extends keyof Extras ? Extras[C] : unknown);
}[ErrorCode];

export type ApiProblem =
  | CodedProblem
  /** The request never got an answer: offline, DNS, timeout (G3, or C10 in the live room). */
  | { code: "NETWORK" }
  /** An answer without a contract code: a proxy's HTML page, a 5xx, a code newer than our contract. */
  | { code: "UNKNOWN"; status: number; rawCode?: string };

/** What a query or mutation throws: TanStack Query sees this, screens read `.problem`. */
export class ApiError extends Error {
  readonly problem: ApiProblem;

  constructor(problem: ApiProblem) {
    super("status" in problem ? `${problem.code} (${problem.status})` : problem.code);
    this.name = "ApiError";
    this.problem = problem;
  }
}

const text = (value: unknown) => (typeof value === "string" ? value : undefined);
/** Santim and milliseconds are non-negative integers (CLAUDE.md rule 3); anything else is dropped. */
const count = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
const dateTime = (value: unknown) =>
  typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : undefined;

/**
 * Maps a failure to an ApiProblem.
 * - `toProblem(error, response)`: openapi-fetch's parsed error body and the non-2xx response.
 * - `toProblem(thrown)`: anything a request threw (→ NETWORK), or an ApiError (→ its problem).
 */
export function toProblem(error: unknown, response?: Response): ApiProblem {
  if (error instanceof ApiError) return error.problem;
  if (!response) return { code: "NETWORK" };

  const status = response.status;
  const body: Partial<Record<keyof Problem, unknown>> =
    typeof error === "object" && error !== null ? error : {};
  const code = body.code;
  if (typeof code !== "string") return { code: "UNKNOWN", status };
  if (!isErrorCode(code)) return { code: "UNKNOWN", status, rawCode: code };

  const common = { status, title: text(body.title), detail: text(body.detail) };
  const problem: CodedProblem =
    code === "INSUFFICIENT_FUNDS"
      ? { ...common, code, shortfallSantim: count(body.shortfallSantim) }
      : code === "TOO_LATE"
        ? { ...common, code, lateByMs: count(body.lateByMs) }
        : code === "ON_BREAK"
          ? { ...common, code, breakUntil: dateTime(body.breakUntil) }
          : { ...common, code };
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
    throw new ApiError(toProblem(error));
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
