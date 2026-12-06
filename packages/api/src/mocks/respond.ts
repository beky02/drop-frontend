// What every mock answer goes through: the request log, the Idempotency-Key guard and replay, and problem+json.
import { HttpResponse } from "msw";
import { isIdempotencyKey } from "../idempotency";
import type { ErrorCode } from "../problem";
import type { components } from "../schema";
import type { UserOperation, WriteOperation } from "./operations";
import type { LoggedRequest, MockDb, StoredAnswer } from "./store";

type Problem = components["schemas"]["Problem"];

/** What handlers and scenarios share: the current state (reset() swaps it), the log, the clock, the URLs. */
export interface MockContext {
  db(): MockDb;
  readonly log: LoggedRequest[];
  now(): Date;
  readonly baseUrl: string;
  readonly liveUrl: string;
  /** A refresh token from an earlier page load of this browser is honoured (the browser mock, F63). */
  readonly earlierPages: boolean;
  /** Answers still being computed, by idempotency scope: a duplicate in flight waits for the first one. */
  readonly inFlight: Map<string, Promise<StoredAnswer | null>>;
  /** The writes whose repeat isn't the stored answer, set by their area's handlers (verify and sign-up, 0.13.25). */
  readonly repeats: Map<UserOperation, MintingWrite>;
  /**
   * A write's checks the server makes before it looks at the key (the body's rules, the consent), set by its area's
   * handlers: a refusal answers ahead of any replay and is never stored, as the server orders them (F42, F30e C1).
   */
  readonly before: Map<UserOperation, (body: unknown) => Response | null>;
  /** `<alias>:LOST` scenarios waiting for their request: the server acts, then the answer is dropped. */
  readonly lost: Map<UserOperation, string[]>;
  /** Called after the user's consent or preferences changed (the browser keeps them across reloads, F02b). */
  readonly onUserChange?: () => void;
}

/** The fields the contract lets a problem carry besides its code (each only on its own code). */
export type ProblemExtras = Partial<
  Pick<
    Problem,
    | "detail"
    | "shortfallSantim"
    | "lateByMs"
    | "breakUntil"
    | "nextChangeAt"
    | "reason"
    | "errors"
    | "triesLeft"
    | "lockedUntil"
  >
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

/** A problem answer outside the typed helpers (a scenario, or a status the contract doesn't declare here). */
export function problemResponse(
  status: number,
  code: ErrorCode,
  extras?: ProblemExtras,
  headers?: Record<string, string>,
): Response {
  return HttpResponse.json(problemBody(status, code, extras), {
    status,
    headers: { ...PROBLEM_INIT.headers, ...headers },
  });
}

/** Operations whose contract requires an Idempotency-Key (checked against openapi.yaml in contract.test.ts). */
export const WRITES: ReadonlySet<UserOperation> = new Set<WriteOperation>([
  "POST /me/consent",
  "PATCH /me/preferences",
  "PUT /me/limits",
  "POST /me/break",
  "POST /drops/{dropId}/registrations",
  "DELETE /drops/{dropId}/registrations",
  "POST /drops/{dropId}/bids",
  "POST /wallet/topups",
  "POST /awards/{dropId}/claim",
  "POST /awards/{dropId}/callback",
  "POST /support/cases",
  // 0.13.0
  "POST /auth/otp/verify",
  "POST /auth/signup",
  "PATCH /me/handle",
  "POST /me/notifications/read",
  "PUT /awards/{dropId}/photo-consent",
  // 0.13.44 (B34b)
  "POST /polls/{pollId}/votes",
]);

/** A request with a session: any bearer token will do (the mock doesn't enforce auth; contract request 001). */
export function isSignedIn(request: Request): boolean {
  return /^Bearer\s+\S/.test(request.headers.get("Authorization") ?? "");
}

/** The operations that hand out sessions: an expired access token never matters to them. */
const AUTH_OPERATIONS: ReadonlySet<UserOperation> = new Set<UserOperation>([
  "POST /auth/telebirr",
  "POST /auth/refresh",
  "POST /auth/otp/request",
  "POST /auth/otp/verify",
  "POST /auth/signup",
  "POST /auth/logout",
]);

/**
 * True for a mock access token (`mock-access-<n>`) issued before `db.auth.accessTokensValidFrom`, or revoked by a
 * verify's or sign-up's replay (`db.auth.revokedSessions`, 0.13.25). Other tokens pass,
 * so tests with a fixed token and a token stored before a browser reload (a fresh mock) keep working (F02b).
 */
function hasExpiredToken(ctx: MockContext, request: Request): boolean {
  const match = /^Bearer\s+mock-access-(\d+)$/.exec(request.headers.get("Authorization") ?? "");
  if (match === null) return false;
  const { accessTokensValidFrom, revokedSessions } = ctx.db().auth;
  return Number(match[1]) < accessTokensValidFrom || revokedSessions.includes(Number(match[1]));
}

async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("Content-Type")?.includes("json")) return null;
  try {
    return await request.clone().json();
  } catch {
    return null;
  }
}

/** `+251911000042` → `+251 9•• ••• •42` (design-spec §8.4); anything else is hidden. */
function maskPhone(value: string): string {
  const match = /^\+251([79])\d{6}(\d\d)$/.exec(value);
  return match ? `+251 ${match[1]}•• ••• •${match[2]}` : "[redacted]";
}

/** What the log keeps of a body: no credentials, no full phone number (the log is read by tests and Playwright). */
function redact(body: unknown): unknown {
  if (!body || typeof body !== "object" || Array.isArray(body)) return body;
  const copy: Record<string, unknown> = { ...(body as Record<string, unknown>) };
  // 0.13.0's phone login: the OTP code and the sign-up token are credentials, the number is someone's (rule 9).
  // 0.13.16 (B23d): a claim's typed recipient name is personal data, never in a log (the contract; security SEC2).
  for (const field of ["authCode", "refreshToken", "code", "signupToken", "recipientName"]) {
    if (field in copy) copy[field] = "[redacted]";
  }
  for (const field of ["contactPhone", "phone"]) {
    if (typeof copy[field] === "string") copy[field] = maskPhone(copy[field]);
  }
  return copy;
}

/**
 * What a key's replay compares: the request body, except the join's (the contract's "Exception: the join", B20b: its
 * optional tick isn't part of the request, so a retry with the same key gets the stored answer with or without it;
 * the sync review C4).
 */
const requestPrint = (op: UserOperation, body: unknown) =>
  fingerprint(op === "POST /drops/{dropId}/registrations" ? null : body);

/** A short fingerprint of a request body: a reused key with another body is refused, without storing the body. */
function fingerprint(body: unknown): string {
  let hash = 0x811c9dc5;
  for (const char of JSON.stringify(body ?? null)) {
    hash = Math.imul(hash ^ char.charCodeAt(0), 0x01000193) >>> 0;
  }
  return hash.toString(16);
}

/** Logs the request (in arrival order) before it is answered; returns the entry and the body as sent. */
export async function logRequest(
  ctx: MockContext,
  op: UserOperation,
  request: Request,
  scenario: string | null = null,
): Promise<{ entry: LoggedRequest; body: unknown }> {
  const url = new URL(request.url);
  const basePath = new URL(ctx.baseUrl).pathname.replace(/\/+$/, "");
  const body = await readJson(request);
  const entry: LoggedRequest = {
    op,
    method: request.method,
    path: url.pathname.slice(basePath.length),
    query: Object.fromEntries(url.searchParams),
    idempotencyKey: request.headers.get("Idempotency-Key"),
    authenticated: isSignedIn(request),
    body: redact(body),
    status: 0,
    replayed: false,
    scenario,
  };
  ctx.log.push(entry);
  return { entry, body };
}

/**
 * For a write: 422 VALIDATION when the Idempotency-Key is missing or isn't a UUID v4, else null (0.4.0 declares it
 * on join, leave and bids; the backend's header validation answers it on every write).
 */
export function keyProblem(op: UserOperation, entry: LoggedRequest): Response | null {
  if (!WRITES.has(op) || isIdempotencyKey(entry.idempotencyKey)) return null;
  return problemResponse(422, "VALIDATION", {
    detail: "Idempotency-Key must be a UUID v4 (one per user action).",
  });
}

/**
 * Which answers a key keeps. Every write keeps its 2xx; a refused action (409 INSUFFICIENT_FUNDS…) stays retryable with
 * the same key (A4b's join after a top-up). Bids differ (0.4.0): the first decision is final, so a 409 is kept too and a
 * retry gets it back even after a top-up. 401/403/404/422/429/503 are never kept: a retry is decided again.
 */
function isStored(op: UserOperation, status: number): boolean {
  if (status >= 200 && status < 300) return true;
  return op === "POST /drops/{dropId}/bids" && status === 409;
}

/** A retry with the same key gets the stored answer back as it was: same status, same body (0.3.0, every write). */
function replay(stored: StoredAnswer) {
  const headers = stored.contentType ? { "Content-Type": stored.contentType } : undefined;
  return new HttpResponse(stored.status === 204 ? null : stored.body, {
    status: stored.status,
    headers,
  });
}

/** Runs the handler; a body that isn't JSON is the client's mistake (422), anything else is a mock bug (thrown). */
async function attempt(entry: LoggedRequest, run: () => Response | Promise<Response>) {
  try {
    return await run();
  } catch (error) {
    if (error instanceof SyntaxError) {
      return problemResponse(422, "VALIDATION", { detail: "The request body isn't valid JSON." });
    }
    entry.status = 500;
    throw error;
  }
}

/**
 * A write whose repeat isn't the stored answer: `POST /auth/otp/verify` and `POST /auth/signup` (B16; contract 0.13.25).
 * A repeat while the first request with its key runs is answered 503 `INTERNAL` + `Retry-After` at once, never after
 * waiting for it; a repeat after a 2xx is the route's own `replay` (a fresh session or sign-up token, voiding the one
 * held), and its 2xx becomes the stored answer, keeping the first's time.
 */
export interface MintingWrite {
  /** First, on every request with a valid key: a refusal (verify's 429 on the number's checks), or null to go on. */
  check?(body: unknown): Response | null;
  replay(stored: StoredAnswer): Response | Promise<Response>;
}

/** The busy answer (the contract's global 503): nothing was changed, the same request may go after `Retry-After`. */
const busy = () =>
  problemResponse(
    503,
    "INTERNAL",
    { detail: "A request with this Idempotency-Key is still in progress." },
    { "Retry-After": "1" },
  );

async function answer(
  ctx: MockContext,
  op: UserOperation,
  entry: LoggedRequest,
  body: unknown,
  run: () => Response | Promise<Response>,
): Promise<Response> {
  if (!WRITES.has(op)) return attempt(entry, run);
  const minting = ctx.repeats.get(op);
  const refused = keyProblem(op, entry);
  if (refused) return refused;
  const limited = minting?.check?.(body);
  if (limited) return limited;
  // The body and the consent before the key: a reused key with a bad body is the body's 422, not a replay (F42).
  const early = ctx.before.get(op)?.(body);
  if (early) return early;

  const scope = `${entry.method} ${entry.path} ${entry.idempotencyKey}`;
  const pending = ctx.inFlight.get(scope);
  if (pending && minting) return busy();
  if (pending) await pending; // same key, first request still running: wait for its answer
  const stored = ctx.db().idempotency[scope];
  if (stored) {
    // One key is one action: the same key with another body is a client bug (contract request 004: 422).
    if (stored.request !== requestPrint(op, body)) {
      return problemResponse(422, "VALIDATION", {
        detail: "This Idempotency-Key was already used for a different request.",
      });
    }
    entry.replayed = true;
    if (!minting) return replay(stored);
    const again = await attempt(entry, () => minting.replay(stored));
    if (isStored(op, again.status)) {
      stored.body = await again.clone().text();
      stored.contentType = again.headers.get("Content-Type");
    }
    return again;
  }

  let settle!: (value: StoredAnswer | null) => void;
  ctx.inFlight.set(scope, new Promise((resolve) => (settle = resolve)));
  try {
    const response = await attempt(entry, run);
    let result: StoredAnswer | null = null;
    if (isStored(op, response.status)) {
      result = {
        status: response.status,
        body: await response.clone().text(),
        contentType: response.headers.get("Content-Type"),
        request: requestPrint(op, body),
        atMs: ctx.now().getTime(),
      };
      ctx.db().idempotency[scope] = result;
    }
    settle(result);
    return response;
  } catch (error) {
    settle(null);
    throw error;
  } finally {
    ctx.inFlight.delete(scope);
  }
}

/**
 * Runs a handler: logs the request; for a write, refuses a missing or malformed key (422 VALIDATION), replays
 * the stored answer for a repeated key on the same method and path (a duplicate still in flight waits for the
 * first), and refuses the same key with another body (422). A pending `<alias>:LOST` scenario lets the server
 * act and store the answer, then drops it, as when the connection fails on the way back. Verify and sign-up repeat
 * by their own rules (`ctx.repeats`).
 */
export async function serve<T>(
  ctx: MockContext,
  op: UserOperation,
  info: { request: Request; response: { untyped(response: Response): T } },
  run: () => Response | Promise<Response>,
): Promise<T> {
  const { entry, body } = await logRequest(ctx, op, info.request);
  // An expired session is refused before anything runs: no state changes, no stored answer, a LOST scenario still
  // waits for the retry. Outside the contract, which declares no 401 here yet (contract request 001).
  if (!AUTH_OPERATIONS.has(op) && hasExpiredToken(ctx, info.request)) {
    entry.status = 401;
    return info.response.untyped(
      stamped(
        ctx,
        problemResponse(401, "UNAUTHENTICATED", { detail: "The access token has expired." }),
      ),
    );
  }
  const lostScenario = ctx.lost.get(op)?.shift();
  if (lostScenario) entry.scenario = lostScenario;
  const response = await answer(ctx, op, entry, body, run);
  entry.status = response.status;
  return info.response.untyped(lostScenario ? HttpResponse.error() : stamped(ctx, response));
}

/** Every REST answer carries `X-Server-Time`, the server's clock in epoch ms (the contract's 0.13.1 rule; F33). */
function stamped(ctx: MockContext, response: Response): Response {
  try {
    response.headers.set("X-Server-Time", String(ctx.now().getTime()));
  } catch {
    // An answer whose headers can't change (a stored replay's original): sent as it is.
  }
  return response;
}
