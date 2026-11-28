// Per-test overrides: one for every (operation, declared error code) — `bid:TOO_LATE`, `join:ON_BREAK`; a code
// declared under two statuses (`auth:INTERNAL`: 502 and 503) answers the first, `{ status }` picks another — plus `<alias>:NETWORK` (the request never arrives) for every operation and `<alias>:LOST` (the server acts,
// the answer never arrives) for every write. A coded or NETWORK override answers before the mock server and
// changes no state; LOST lets the mock server answer, then drops the answer. Each request is logged once, with
// the scenario's name.
import { HttpResponse, http, type HttpHandler } from "msw";
import { HANDLE_RULE_REASONS, type ErrorCode } from "../problem";
import {
  OPERATIONS,
  USER_OPERATIONS,
  splitOperation,
  type UserOperation,
  type WriteOperation,
} from "./operations";
import {
  WRITES,
  keyProblem,
  logRequest,
  problemResponse,
  type MockContext,
  type ProblemExtras,
} from "./respond";
import { myDropState } from "./store";

type Ops = typeof OPERATIONS;
type CodesOf<Op extends UserOperation> = Ops[Op]["errors"][keyof Ops[Op]["errors"]] extends infer L
  ? L extends readonly (infer C)[]
    ? C & string
    : never
  : never;

/** `bid:TOO_LATE`, `join:INSUFFICIENT_FUNDS`, … — every code the contract declares, per operation. */
export type CodedScenario = {
  [Op in UserOperation]: `${Ops[Op]["alias"]}:${CodesOf<Op>}`;
}[UserOperation];
/** `wallet:NETWORK`, … — fetch rejects (offline, DNS, timeout) for any operation. */
export type NetworkScenario = `${Ops[UserOperation]["alias"]}:NETWORK`;
/** `join:LOST`, … — a write the server carried out whose answer never reached the client (CLAUDE.md rule 5). */
export type LostScenario = `${Ops[WriteOperation]["alias"]}:LOST`;
export type ScenarioName = CodedScenario | NetworkScenario | LostScenario;

export interface Scenario {
  op: UserOperation;
  /** The declared HTTP status (the first one, for a code declared under several), NETWORK or LOST. */
  status: number | "NETWORK" | "LOST";
  /** Every status the contract declares this code under, for this operation (empty for NETWORK and LOST). */
  statuses: readonly number[];
  code: ErrorCode | null;
}

export interface ScenarioOptions extends ProblemExtras {
  /** Answer only the next matching request, then let the mock server answer again. */
  once?: boolean;
  /** Another status the contract declares the code under (`auth:INTERNAL`, `{ status: 503 }`). */
  status?: number;
  /** The Retry-After a 429 or 503 carries, in whole seconds (default 1; contract `RetryAfter`, at least 1). */
  retryAfterS?: number;
}

/** The statuses whose answers the contract gives a Retry-After header (RateLimited, Busy, the auth 503s). */
export const RETRY_AFTER_STATUSES: ReadonlySet<number> = new Set([429, 503]);

function buildScenarios(): Record<ScenarioName, Scenario> {
  const all: Record<string, Scenario> = {};
  for (const op of USER_OPERATIONS) {
    const { alias, errors } = OPERATIONS[op];
    for (const [status, codes] of Object.entries(errors) as [string, readonly ErrorCode[]][]) {
      for (const code of codes) {
        const known = all[`${alias}:${code}`];
        if (known) known.statuses = [...known.statuses, Number(status)];
        else
          all[`${alias}:${code}`] = {
            op,
            status: Number(status),
            statuses: [Number(status)],
            code,
          };
      }
    }
    all[`${alias}:NETWORK`] = { op, status: "NETWORK", statuses: [], code: null };
    if (WRITES.has(op)) all[`${alias}:LOST`] = { op, status: "LOST", statuses: [], code: null };
  }
  return all as Record<ScenarioName, Scenario>;
}

export const SCENARIOS = buildScenarios();
export const SCENARIO_NAMES = Object.keys(SCENARIOS) as ScenarioName[];

export function isScenarioName(value: unknown): value is ScenarioName {
  return typeof value === "string" && Object.hasOwn(SCENARIOS, value);
}

const SEC = 1000;
const ETB = (birr: number) => birr * 100;

/** The extra field each code may carry (contract: "Only for …"). */
const EXTRA_OWNER = {
  shortfallSantim: "INSUFFICIENT_FUNDS",
  lateByMs: "TOO_LATE",
  breakUntil: "ON_BREAK",
  nextChangeAt: "HANDLE_CHANGE_TOO_SOON", // 0.13.8 (B16e)
  reason: "HANDLE_INVALID", // the rule a handle breaks (F30c: each reason's line)
} as const satisfies Partial<Record<keyof ProblemExtras, ErrorCode>>;

/**
 * The extras a code carries by default. The shortfall comes from the state when the balance is short (entry
 * fee or next fee − balance), else from the design: join ETB 4 (A4b: entry 10, balance 6), bid ETB 6 (C9a:
 * balance 4, next bid 10). 0.4 s late (C8); a break that ends in 24 h.
 */
function defaultExtras(
  ctx: MockContext,
  op: UserOperation,
  code: ErrorCode,
  dropId: string,
): ProblemExtras {
  const db = ctx.db();
  switch (code) {
    case "INSUFFICIENT_FUNDS": {
      const isBid = op === "POST /drops/{dropId}/bids";
      const fee = isBid
        ? (myDropState(db, dropId).nextFeeSantim ?? 0)
        : (db.drops[dropId]?.entryFeeSantim ?? 0);
      const short = fee - db.wallet.balanceSantim;
      return { shortfallSantim: short > 0 ? short : isBid ? ETB(6) : ETB(4) };
    }
    case "TOO_LATE":
      return { lateByMs: 400 };
    case "ON_BREAK":
      return { breakUntil: new Date(ctx.now().getTime() + 24 * 3600 * SEC).toISOString() };
    // 0.13.8 (B16e): each always present with its code — the next rename 30 days on; the first rule a handle breaks.
    case "HANDLE_CHANGE_TOO_SOON":
      return { nextChangeAt: new Date(ctx.now().getTime() + 30 * 24 * 3600 * SEC).toISOString() };
    case "HANDLE_INVALID":
      return { reason: "TOO_SHORT" };
    default:
      return {};
  }
}

const RFC3339 = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?(Z|[+-]\d\d:\d\d)$/;

/**
 * Options are checked at runtime too: sessionStorage["drop.mocks"] and `window.__dropMocks.use()` bypass the types,
 * and a problem the contract can't produce (another code, a field it lacks, a wrong type) must never be answered.
 */
function checkOptions(name: string, scenario: Scenario, options: Record<string, unknown>) {
  const { code, statuses } = scenario;
  const status = options.status ?? scenario.status;
  for (const [field, value] of Object.entries(options)) {
    const fail = (why: string) => {
      throw new Error(`Scenario "${name}": option ${field} ${why}.`);
    };
    if (field === "once") {
      if (typeof value !== "boolean") fail("must be true or false");
    } else if (field === "status") {
      if (!statuses.includes(value as number)) {
        fail(
          `must be a status the contract declares ${code ?? "it"} under (${statuses.join(", ")})`,
        );
      }
    } else if (field === "retryAfterS") {
      if (!RETRY_AFTER_STATUSES.has(status as number)) fail("is only for a 429 or 503 answer");
      if (!Number.isSafeInteger(value) || (value as number) < 1) fail("must be a whole number ≥ 1");
    } else if (field === "detail") {
      if (typeof value !== "string") fail("must be a string");
    } else if (Object.hasOwn(EXTRA_OWNER, field)) {
      const owner = EXTRA_OWNER[field as keyof typeof EXTRA_OWNER];
      if (owner !== code) fail(`belongs to ${owner} only (contract, Problem)`);
      if (field === "reason") {
        if (!(HANDLE_RULE_REASONS as readonly unknown[]).includes(value))
          fail(`must be one of HANDLE_INVALID's reasons (${HANDLE_RULE_REASONS.join(", ")})`);
      } else if (field === "breakUntil" || field === "nextChangeAt") {
        if (typeof value !== "string" || !RFC3339.test(value))
          fail("must be an RFC 3339 date-time");
      } else if (!Number.isSafeInteger(value) || (value as number) < 0) {
        fail("must be a non-negative integer");
      }
    } else {
      fail("isn't one a scenario takes (once, detail, or its code's own field)");
    }
  }
}

/** The MSW handler for a scenario; prepend it with `server.use()` / `worker.use()`. */
export function scenarioHandler(
  ctx: MockContext,
  name: ScenarioName,
  options: ScenarioOptions = {},
): HttpHandler {
  if (!isScenarioName(name)) {
    throw new Error(`Unknown mock scenario "${String(name)}". Known: ${SCENARIO_NAMES.join(", ")}`);
  }
  const scenario = SCENARIOS[name];
  checkOptions(name, scenario, options as Record<string, unknown>);
  const { op, code } = scenario;
  const { once = false, status = scenario.status, retryAfterS = 1, ...extras } = options;
  const [method, path] = splitOperation(op);
  const url = `${ctx.baseUrl}${path.replace(/\{(\w+)\}/g, ":$1")}`;
  const route = http[method.toLowerCase() as Lowercase<typeof method>];
  return route(
    url,
    async ({ request, params }) => {
      if (status === "LOST") {
        // Fall through to the mock server, which acts, logs and stores the answer, then drops it (serve()).
        const queue = ctx.lost.get(op) ?? [];
        queue.push(name);
        ctx.lost.set(op, queue);
        return undefined;
      }
      const { entry } = await logRequest(ctx, op, request, name);
      if (status === "NETWORK" || code === null) {
        entry.status = "NETWORK";
        return HttpResponse.error();
      }
      // An override on a write still refuses a missing key: a test of an error path must notice a lost key.
      const refused = keyProblem(op, entry);
      const response =
        refused ??
        problemResponse(
          status,
          code,
          { ...defaultExtras(ctx, op, code, String(params.dropId ?? "")), ...extras },
          RETRY_AFTER_STATUSES.has(status) ? { "Retry-After": String(retryAfterS) } : undefined,
        );
      entry.status = response.status;
      return response;
    },
    { once },
  );
}
