// Per-test overrides: one for every (operation, declared error status, code) — `bid:TOO_LATE`, `join:ON_BREAK`
// — plus `<alias>:NETWORK` (fetch rejects) for every operation. An override answers before the mock server and
// changes no state; its request is logged with the scenario's name.
import { HttpResponse, http, type HttpHandler } from "msw";
import type { ErrorCode } from "../problem";
import { OPERATIONS, USER_OPERATIONS, splitOperation, type UserOperation } from "./operations";
import { logRequest, problemResponse, type MockContext, type ProblemExtras } from "./respond";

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
export type ScenarioName = CodedScenario | NetworkScenario;

export interface Scenario {
  op: UserOperation;
  /** The declared HTTP status, or NETWORK. */
  status: number | "NETWORK";
  code: ErrorCode | null;
}

export interface ScenarioOptions extends ProblemExtras {
  /** Answer only the next matching request, then let the mock server answer again. */
  once?: boolean;
}

function buildScenarios(): Record<ScenarioName, Scenario> {
  const all: Record<string, Scenario> = {};
  for (const op of USER_OPERATIONS) {
    const { alias, errors } = OPERATIONS[op];
    for (const [status, codes] of Object.entries(errors) as [string, readonly ErrorCode[]][]) {
      for (const code of codes) all[`${alias}:${code}`] = { op, status: Number(status), code };
    }
    all[`${alias}:NETWORK`] = { op, status: "NETWORK", code: null };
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

/**
 * The extras a code carries by default, from the design: join's shortfall ETB 4 (A4b: entry 10, balance 6),
 * a bid's ETB 6 (C9a: balance 4, next bid 10), 0.4 s late (C8), a break that ends in 24 h.
 */
function defaultExtras(op: UserOperation, code: ErrorCode, now: Date): ProblemExtras {
  switch (code) {
    case "INSUFFICIENT_FUNDS":
      return { shortfallSantim: op === "POST /drops/{dropId}/bids" ? ETB(6) : ETB(4) };
    case "TOO_LATE":
      return { lateByMs: 400 };
    case "ON_BREAK":
      return { breakUntil: new Date(now.getTime() + 24 * 3600 * SEC).toISOString() };
    default:
      return {};
  }
}

/** The MSW handler for a scenario; prepend it with `server.use()` / `worker.use()`. */
export function scenarioHandler(
  ctx: MockContext,
  name: ScenarioName,
  { once = false, ...extras }: ScenarioOptions = {},
): HttpHandler {
  if (!isScenarioName(name)) {
    throw new Error(`Unknown mock scenario "${String(name)}". Known: ${SCENARIO_NAMES.join(", ")}`);
  }
  const { op, status, code } = SCENARIOS[name];
  const [method, path] = splitOperation(op);
  const url = `${ctx.baseUrl}${path.replace(/\{(\w+)\}/g, ":$1")}`;
  const route = http[method.toLowerCase() as Lowercase<typeof method>];
  return route(
    url,
    async ({ request }) => {
      const entry = await logRequest(ctx, op, request, name);
      if (status === "NETWORK" || code === null) {
        entry.status = "NETWORK";
        return HttpResponse.error();
      }
      entry.status = status;
      return problemResponse(status, code, { ...defaultExtras(op, code, ctx.now()), ...extras });
    },
    { once },
  );
}
