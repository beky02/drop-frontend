// What every area's handlers share: the typed openapi-msw `http` over the generated `paths`, the current state, the
// clock, and the answers several areas give alike.
import { createOpenApiHttp, type OpenApiHttpHandlers } from "openapi-msw";
import type { paths } from "../../schema";
import { problemResponse, type MockContext } from "../respond";
import type { MockDb } from "../store";

export interface HandlerKit {
  readonly ctx: MockContext;
  /** openapi-msw over `paths`: path, params, query, body and every `response(status).json(body)` checked. */
  readonly http: OpenApiHttpHandlers<paths>;
  /** The current state (reset() swaps it, so read it per request). */
  db(): MockDb;
  now(): Date;
  /** `now` plus an offset, as an ISO instant. */
  at(offsetMs: number): string;
}

export function createHandlerKit(ctx: MockContext): HandlerKit {
  const now = () => ctx.now();
  return {
    ctx,
    http: createOpenApiHttp<paths>({ baseUrl: ctx.baseUrl }),
    db: () => ctx.db(),
    now,
    at: (offsetMs) => new Date(now().getTime() + offsetMs).toISOString(),
  };
}

/** An unknown drop id: 404 NOT_FOUND (declared on most drop routes since 0.3.0; contract request 007 for the rest). */
export const unknownDrop = () => problemResponse(404, "NOT_FOUND");

/**
 * Money in a request must be what the contract says: integer santim, at least `minimum`. Anything else (ETB sent
 * as santim, a float from `19.99 * 100`) is refused before it moves money with 422 VALIDATION, as the backend
 * refuses a malformed body (0.2.0 conventions).
 */
export const badAmount = (value: unknown, minimum: number, maximum = Number.MAX_SAFE_INTEGER) =>
  value !== undefined &&
  !(Number.isSafeInteger(value) && (value as number) >= minimum && (value as number) <= maximum)
    ? problemResponse(422, "VALIDATION", {
        detail:
          maximum === Number.MAX_SAFE_INTEGER
            ? `Amounts are integer santim, at least ${minimum}.`
            : `Amounts are integer santim, ${minimum} to ${maximum}.`,
      })
    : null;

/** A v4-shaped UUID from a counter: stable across runs, unique within one mock server. */
export function mockUuid(prefix: string, n: number): string {
  return `${prefix.padEnd(8, "0").slice(0, 8)}-0000-4000-8000-${String(n).padStart(12, "0")}`;
}
