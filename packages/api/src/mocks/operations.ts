// The user-facing operations the mocks answer (everything in the contract but /admin, /webhooks and the share
// host's page), each with
// a short alias for scenario names and the error answers the contract declares for it. The types come from the
// generated `paths`: a new operation, or a new error status on one, fails typecheck until its area lists it.
import type { ErrorCode } from "../problem";
import type { paths } from "../schema";
import * as auth from "./areas/auth/operations";
import * as awards from "./areas/awards/operations";
import * as bids from "./areas/bids/operations";
import * as config from "./areas/config/operations";
import * as drops from "./areas/drops/operations";
import * as join from "./areas/join/operations";
import * as live from "./areas/live/operations";
import * as me from "./areas/me/operations";
import * as notifications from "./areas/notifications/operations";
import * as polls from "./areas/polls/operations";
import * as publicReads from "./areas/public/operations";
import * as support from "./areas/support/operations";
import * as wallet from "./areas/wallet/operations";
import * as winners from "./areas/winners/operations";

type Method = "get" | "put" | "post" | "delete" | "patch";

type OperationsOf<P extends keyof paths> = {
  [M in Method]: [NonNullable<paths[P][M]>] extends [never]
    ? never
    : `${Uppercase<M>} ${P & string}`;
}[Method];

/** Every operation in the contract, as `"POST /drops/{dropId}/bids"`. */
export type Operation = { [P in keyof paths]: OperationsOf<P> }[keyof paths];

/**
 * The operations the mini-app calls: not the back office, not telebirr's webhooks, and not the share host's page
 * (`GET /share/{code}`, 0.13.14: served to messengers and browsers through the share host; the app never calls it).
 */
export type UserOperation = Exclude<
  Operation,
  `${string} /admin${string}` | `${string} /webhooks/${string}` | `${string} /share/${string}`
>;

type MethodOf<Op> = Op extends `${infer M} ${string}` ? Lowercase<M> & Method : never;
export type PathOf<Op> = Op extends `${string} ${infer P}` ? P & keyof paths : never;

/** The contract's definition of an operation: parameters, request body and responses. */
export type OperationDef<Op extends Operation> = NonNullable<paths[PathOf<Op>][MethodOf<Op>]>;

/** The statuses in a responses map that aren't a success (anything but 2xx, and 304: `GET /config`'s cache answer). */
export type ErrorStatusOf<Responses> = Exclude<
  keyof Responses,
  200 | 201 | 202 | 203 | 204 | 206 | 304
>;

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

/** An area's rows (mocks/areas/<area>/operations.ts): each one's error statuses still checked exactly. */
export type AreaOperations = Partial<OperationTable>;

// Every area's rows, all 14 listed (mocks/areas/index.ts), so a task edits its own area's operations.ts only. Where
// the contract lists the codes (join and bid 409s), they are copied from its description. Where it declares a bare
// Problem, the code is the one its name implies (contract request 002) — any other code on those answers is
// undocumented.
export const OPERATIONS = {
  ...auth.OPERATIONS,
  ...me.OPERATIONS,
  ...drops.OPERATIONS,
  ...join.OPERATIONS,
  ...bids.OPERATIONS,
  ...wallet.OPERATIONS,
  ...awards.OPERATIONS,
  ...support.OPERATIONS,
  ...live.OPERATIONS,
  ...publicReads.OPERATIONS,
  ...config.OPERATIONS,
  ...winners.OPERATIONS,
  ...notifications.OPERATIONS,
  ...polls.OPERATIONS,
} as const satisfies OperationTable;

export const USER_OPERATIONS = Object.keys(OPERATIONS) as UserOperation[];

export type Alias = (typeof OPERATIONS)[UserOperation]["alias"];

/** `"GET /drops/{dropId}"` → `["GET", "/drops/{dropId}"]`. */
export function splitOperation(op: UserOperation): [method: Uppercase<Method>, path: string] {
  const [method, path] = op.split(" ") as [Uppercase<Method>, string];
  return [method, path];
}
