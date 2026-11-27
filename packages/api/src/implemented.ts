// What the real server hasn't built yet (contract 0.13.0's marks, `implemented.gen.ts`), and the live-mode gate that
// never sends it (F23). Mock mode builds everything: the gate is installed only in live mode (`createApiClient`'s
// `gateUnimplemented`). A marked response field is optional in the types: whoever reads one keeps a fallback.
import type { Middleware } from "openapi-fetch";
import { NOT_IMPLEMENTED, REQUEST_BODY_SCHEMAS } from "./implemented.gen";
import { ApiError } from "./problem";

/** Which table a key is in: an operation, a property, a WS message… (a WS message and a WS property may share a key). */
export type MarkKind = keyof typeof NOT_IMPLEMENTED;

const table = (kind: MarkKind) => NOT_IMPLEMENTED[kind] as Readonly<Record<string, string>>;

/** The task that builds `key` (`"B19"`), or undefined once the real server has built it. */
export const taskOf = (kind: MarkKind, key: string): string | undefined =>
  Object.hasOwn(table(kind), key) ? table(kind)[key] : undefined;

/** True once the real server serves `key` (a screen hides what isn't, in live mode). */
export const isImplemented = (kind: MarkKind, key: string): boolean =>
  taskOf(kind, key) === undefined;

/** The first marked thing a request would send, as `[key, task]`, or null when all of it is built. */
export function unimplementedIn(
  op: string,
  query: URLSearchParams,
  body: unknown,
): [key: string, task: string] | null {
  const found = (kind: MarkKind, key: string) => {
    const task = taskOf(kind, key);
    return task === undefined ? null : ([key, task] as [string, string]);
  };
  const hit = found("operations", op);
  if (hit) return hit;
  for (const [name, value] of query) {
    const param = found("parameters", `${op}?${name}`) ?? found("values", `${op}?${name}.${value}`);
    if (param) return param;
  }
  if (body !== undefined) {
    const whole = found("requestBodies", `${op} body`);
    if (whole) return whole;
  }
  if (body && typeof body === "object" && !Array.isArray(body)) {
    const schema = (REQUEST_BODY_SCHEMAS as Readonly<Record<string, string>>)[op];
    // An inline body is keyed `<op> body.<field>`; a `$ref`'d one at its component (F22c C1).
    const prefixes = [`${op} body`, ...(schema ? [schema] : [])];
    for (const [field, value] of Object.entries(body)) {
      for (const prefix of prefixes) {
        const mark =
          found("properties", `${prefix}.${field}`) ??
          (typeof value === "string" ? found("values", `${prefix}.${field}.${value}`) : null);
        if (mark) return mark;
      }
    }
  }
  return null;
}

/**
 * Live mode only: refuses, before it leaves, a request the real server hasn't built (a marked operation, body,
 * body field, query parameter or enum value) with the typed `NOT_AVAILABLE_YET`. Bodies are exact on the server
 * (a marked field would answer 422) and an unknown query parameter is silently ignored, so neither may be sent.
 */
export const notImplementedGate: Middleware = {
  async onRequest({ request, schemaPath }) {
    const op = `${request.method.toUpperCase()} ${schemaPath}`;
    let body: unknown;
    if (request.body !== null) {
      const text = await request.clone().text();
      try {
        body = text === "" ? undefined : JSON.parse(text);
      } catch {
        body = text;
      }
    }
    const hit = unimplementedIn(op, new URL(request.url).searchParams, body);
    if (hit) throw new ApiError({ code: "NOT_AVAILABLE_YET", key: hit[0], task: hit[1] });
    return request;
  },
};
