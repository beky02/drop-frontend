// What every mock answer goes through: the request log, the Idempotency-Key guard and replay, and problem+json.
import { HttpResponse } from "msw";
import { isIdempotencyKey } from "../idempotency";
import type { ErrorCode } from "../problem";
import type { components } from "../schema";
import type { UserOperation } from "./operations";
import type { LoggedRequest, MockDb } from "./store";

type Problem = components["schemas"]["Problem"];

/** What handlers and scenarios share: the current state (reset() swaps it), the log, the clock, the URLs. */
export interface MockContext {
  db(): MockDb;
  readonly log: LoggedRequest[];
  now(): Date;
  readonly baseUrl: string;
  readonly liveUrl: string;
}

/** The fields the contract lets a problem carry besides its code (each only on its own code). */
export type ProblemExtras = Partial<
  Pick<Problem, "detail" | "shortfallSantim" | "lateByMs" | "breakUntil">
>;

export const PROBLEM_INIT = { headers: { "Content-Type": "application/problem+json" } };

/** `TOO_LATE` → `{ type: "https://drop.et/problems/too-late", title: "Too late", … }` (the contract's example). */
export function problemBody(status: number, code: ErrorCode, extras: ProblemExtras = {}): Problem {
  const words = code.toLowerCase().replaceAll("_", " ");
  return {
    type: `https://drop.et/problems/${code.toLowerCase().replaceAll("_", "-")}`,
    title: words.charAt(0).toUpperCase() + words.slice(1),
    status,
    code,
    ...extras,
  };
}

/** A problem answer outside the typed helpers: a status the contract doesn't declare for the operation. */
export function problemResponse(status: number, code: ErrorCode, extras?: ProblemExtras): Response {
  return HttpResponse.json(problemBody(status, code, extras), { status, ...PROBLEM_INIT });
}

/** Operations whose contract requires an Idempotency-Key (checked against openapi.yaml in contract.test.ts). */
export const WRITES: ReadonlySet<UserOperation> = new Set<UserOperation>([
  "POST /me/consent",
  "PATCH /me/preferences",
  "PUT /me/limits",
  "POST /me/break",
  "POST /drops/{dropId}/registrations",
  "DELETE /drops/{dropId}/registrations",
  "POST /drops/{dropId}/bids",
  "POST /wallet/topups",
  "POST /wallet/returns",
  "POST /awards/{dropId}/claim",
  "POST /awards/{dropId}/callback",
  "POST /support/cases",
]);

/** A request with a session: any bearer token will do (the mock doesn't enforce auth; contract request 001). */
export function isSignedIn(request: Request): boolean {
  return /^Bearer\s+\S/.test(request.headers.get("Authorization") ?? "");
}

async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("Content-Type")?.includes("json")) return null;
  try {
    return await request.clone().json();
  } catch {
    return null;
  }
}

/** Logs the request (in arrival order) before it is answered. */
export async function logRequest(
  ctx: MockContext,
  op: UserOperation,
  request: Request,
  scenario: string | null = null,
): Promise<LoggedRequest> {
  const url = new URL(request.url);
  const basePath = new URL(ctx.baseUrl).pathname.replace(/\/+$/, "");
  const entry: LoggedRequest = {
    op,
    method: request.method,
    path: url.pathname.slice(basePath.length),
    query: Object.fromEntries(url.searchParams),
    idempotencyKey: request.headers.get("Idempotency-Key"),
    authenticated: isSignedIn(request),
    body: await readJson(request),
    status: 0,
    replayed: false,
    scenario,
  };
  ctx.log.push(entry);
  return entry;
}

function replay(
  op: UserOperation,
  stored: { status: number; body: string; contentType: string | null },
) {
  // The contract documents join's replay as "200 Already joined (idempotent replay …)"; for the other writes
  // it documents none, so the original answer comes back as it was (contract request 004).
  const status = op === "POST /drops/{dropId}/registrations" ? 200 : stored.status;
  const headers = stored.contentType ? { "Content-Type": stored.contentType } : undefined;
  return new HttpResponse(stored.status === 204 ? null : stored.body, { status, headers });
}

/**
 * Runs a handler: logs the request; for a write, refuses a missing or malformed key (400 VALIDATION) and
 * replays the stored answer for a repeated key on the same method and path. Only a 2xx is stored: a refused
 * action (409 INSUFFICIENT_FUNDS…) must stay retryable with the same key (the A4b re-join after a top-up).
 */
export async function serve<T>(
  ctx: MockContext,
  op: UserOperation,
  info: { request: Request; response: { untyped(response: Response): T } },
  run: () => Response | Promise<Response>,
): Promise<T> {
  const entry = await logRequest(ctx, op, info.request);
  let response: Response;
  if (!WRITES.has(op)) {
    response = await run();
  } else if (!isIdempotencyKey(entry.idempotencyKey)) {
    response = problemResponse(400, "VALIDATION", {
      detail: "Idempotency-Key must be a UUID v4 (one per user action).",
    });
  } else {
    const scope = `${entry.method} ${entry.path} ${entry.idempotencyKey}`;
    const stored = ctx.db().idempotency[scope];
    if (stored) {
      entry.replayed = true;
      response = replay(op, stored);
    } else {
      response = await run();
      if (response.status >= 200 && response.status < 300) {
        ctx.db().idempotency[scope] = {
          status: response.status,
          body: await response.clone().text(),
          contentType: response.headers.get("Content-Type"),
        };
      }
    }
  }
  entry.status = response.status;
  return info.response.untyped(response);
}
