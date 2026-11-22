// The signed-in session (TDD §2.1, F02b): telebirr auth code → POST /auth/telebirr → tokens in memory and one
// sessionStorage key (never localStorage, a cookie, the URL or a log). Every API request reads the access token from
// here; a 401 triggers one shared POST /auth/refresh and the request is sent once more, as it was, with the new token.
// Requests wait for a sign-in or refresh in progress, so each of their steps is bounded (SESSION_TIMING), and a refresh
// token that may have been used is never sent again (the contract's Sessions rule, F05d).
import { ApiError, toProblem, unwrap, type ApiClient, type ApiProblem } from "@drop/api";
import { TelebirrError, type TelebirrBridge } from "@drop/telebirr";

/** The one storage key for the session: `{ accessToken, refreshToken, consentRequired }`. */
export const SESSION_STORAGE_KEY = "drop.session";

export type SessionStatus = "idle" | "signing-in" | "signed-in" | "anonymous" | "error";

export interface SessionSnapshot {
  /** `anonymous`: no telebirr here (a browser): no session, public reads only. */
  status: SessionStatus;
  /** The server says the user hasn't accepted the current rules: show A1 (`/welcome`). */
  consentRequired: boolean;
  /** Why the sign-in failed: `offline` (G3) or anything else (the generic error). Only when `status` is `error`. */
  error?: "offline" | "failed";
  /**
   * Whom requests and sockets speak for, as a number (F02d). It changes once per hand-over to another identity:
   * - when it begins: a refused refresh, the automatic sign-ins' limit, or a sign-in after `anonymous` or `error`;
   * - when telebirr has answered: the sign-in after a spent refresh token (F05e G1), so the room stays until then.
   * It doesn't change through the first sign-in, a token refresh or consent changes. It is not a user id (the contract's Session has none): any new session that
   * isn't a refresh may be someone else. The live socket and the user's cached data follow it (live.tsx,
   * query-client.ts).
   */
  identity: number;
}

export interface Session {
  /** Starts the session once: the stored one, or a sign-in through telebirr. Later calls return the same promise. */
  start(): Promise<void>;
  /** The access token for a request; waits for a sign-in or refresh in progress. Null without a session. */
  getToken(): Promise<string | null>;
  /** The API client's fetch: on a 401, one shared refresh, then the same request once more with the new token. */
  fetch(request: Request): Promise<Response>;
  /**
   * After a failed sign-in ("Try again"): sign in again with a new code. While a sign-in runs it is that one: no second
   * code (F02e). Never rejects.
   */
  retry(): Promise<void>;
  /** After `POST /me/consent` answers 204 (F02c). */
  markConsented(): void;
  /**
   * After a request answered `CONSENT_REQUIRED` (design-spec §6 → A1, F02c): the server wants consent again (a new
   * rules version, or a session that skipped A1). Stored, so a reload still asks.
   */
  requireConsent(): void;
  /**
   * The sign-in or refresh in progress, or null. It always ends and never rejects: the live client's ticket timeout
   * waits for it (F05d H3). Each step has its bound (SESSION_TIMING), so one can take 80 s (code 60 s + exchange
   * 20 s), or 100 s after a refused refresh (20 s more).
   */
  pending(): Promise<void> | null;
  subscribe(listener: () => void): () => void;
  getSnapshot(): SessionSnapshot;
}

export interface SessionOptions {
  /** A client without a token or this session's refresh: for `/auth/telebirr` and `/auth/refresh` only. */
  authApi: ApiClient;
  /** The API's base URL: requests below `<base>/auth/` never trigger a refresh. */
  baseUrl: string;
  /** The bridge for this build (chosen at build time in api.ts, never from isInTelebirr()). */
  loadBridge: () => Promise<TelebirrBridge>;
  /** sessionStorage (undefined while prerendering, or when the WebView blocks it: memory still works). */
  storage: () => Storage | undefined;
  /** The network: globalThis.fetch. */
  send: (request: Request) => Promise<Response>;
}

/** How long each step of the session may take (F05d plan H1): a wait for a token always ends. */
export const SESSION_TIMING = {
  /**
   * `POST /auth/refresh` and `POST /auth/telebirr` without an answer, body included → NETWORK. Longer than a ticket's
   * 10 s: giving up a refresh costs a telebirr sign-in, and the exchange waits for telebirr on the server.
   */
  authRequestMs: 20_000,
  /** telebirr's `getAuthCode()` without an answer → the sign-in error (the user's decision: time to read a prompt). */
  authCodeMs: 60_000,
} as const;

/**
 * How often the session may ask telebirr by itself (F05e G2, the user's decision): after a spent token or a refused
 * refresh, at most `max` times in any `windowMs` (one access token's lifetime). Past that: the sign-in error, whose
 * "Try again" is the user's. That one and the page's first sign-in don't count, and nothing but time clears the count.
 */
const AUTO_SIGN_IN = { max: 3, windowMs: 15 * 60_000 } as const;

type Tokens = { accessToken: string; refreshToken: string };

/** Every field of a snapshot: a new field must be listed here, or `publish` would drop a change to it (F02e). */
const SNAPSHOT_FIELDS = ["status", "consentRequired", "error", "identity"] as const;
type Unlisted = Exclude<keyof SessionSnapshot, (typeof SNAPSHOT_FIELDS)[number]>;
const allListed: [Unlisted] extends [never] ? true : Unlisted = true;
void allListed;
const sameSnapshot = (a: SessionSnapshot, b: SessionSnapshot) =>
  SNAPSHOT_FIELDS.every((field) => a[field] === b[field]);
type Stored = Tokens & { consentRequired: boolean };

const isToken = (value: unknown): value is string => typeof value === "string" && value !== "";

/**
 * What we use and store of a session, or null if `value` isn't one. The stored value and both auth answers pass it
 * before anything changes: a 2xx without a session is never adopted (F05e C1).
 */
function sessionOf(value: unknown): Stored | null {
  if (!value || typeof value !== "object") return null;
  const { accessToken, refreshToken, consentRequired } = value as Record<string, unknown>;
  return isToken(accessToken) && isToken(refreshToken) && typeof consentRequired === "boolean"
    ? { accessToken, refreshToken, consentRequired }
    : null;
}

/** How asking telebirr ended: a session, or why there is none (`offline`: the exchange got no answer). */
type SignInAnswer = Stored | "anonymous" | "offline" | "failed";

/** A stored session if it has the shape we write, else null. */
function readStored(storage: Storage | undefined): Stored | null {
  let raw: string | null | undefined;
  try {
    raw = storage?.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    return sessionOf(JSON.parse(raw));
  } catch {
    return null; // not JSON
  }
}

/**
 * `run`'s answer, or `late()` when none came within `ms`: its signal is aborted, and the wait ends even if the step
 * ignores that (telebirr's bridge can't be cancelled; a body can stall after its headers).
 */
async function within<T>(
  ms: number,
  run: (signal: AbortSignal) => Promise<T>,
  late: () => Error,
): Promise<T> {
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timedOut = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(late()); // first, so the caller gets this rather than the abort's error
      abort.abort();
    }, ms);
  });
  try {
    return await Promise.race([run(abort.signal), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}
const noAnswer = () => new ApiError({ code: "NETWORK" });

/**
 * The wait before the token may be sent again, for the only failed refreshes that didn't use it: the API's own
 * problem+json 429 RATE_LIMITED (1 s when Retry-After can't be read) and 503 INTERNAL with Retry-After (contract
 * Sessions). Null for every other answer: the token may have been used.
 */
function unusedForMs(problem: ApiProblem, response: Response): number | null {
  if (!/^application\/problem\+json\b/i.test(response.headers.get("Content-Type") ?? "")) {
    return null;
  }
  if (response.status === 429 && problem.code === "RATE_LIMITED") {
    return (problem.retryAfterS ?? 1) * 1000;
  }
  // `retryAfterS` is only ever on the busy answer (toProblem: 503 INTERNAL).
  return response.status === 503 && problem.code === "UNKNOWN" && problem.retryAfterS !== undefined
    ? problem.retryAfterS * 1000
    : null;
}

const bearerOf = (request: Request) =>
  /^Bearer\s+(\S+)$/.exec(request.headers.get("Authorization") ?? "")?.[1] ?? null;

export function createSession(options: SessionOptions): Session {
  const { authApi, loadBridge, storage, send } = options;
  const authBase = `${options.baseUrl.replace(/\/+$/, "")}/auth/`;
  const isAuthRequest = (url: string) => url.startsWith(authBase);

  let tokens: Tokens | null = null;
  /**
   * The refresh token in `tokens` was sent and may have been used (F05d H2): it is never sent again and never stored,
   * so a reload can't send it either. The next 401 signs in instead (replaceSpentSession).
   */
  let refreshSpent = false;
  /** `performance.now()` before which an unused refresh token isn't sent again (its answer's Retry-After). */
  let refreshNotBefore = 0;
  /**
   * Refreshes, and spent tokens' sign-ins, that failed with the session kept and its token spent: a 401 for a request
   * sent before one starts nothing (SEC4).
   */
  let failedRenewals = 0;
  /** When the session last asked telebirr by itself (`performance.now()`), within AUTO_SIGN_IN's window. */
  let autoSignIns: number[] = [];
  let identity = 0;
  /** The current identity has settled (signed-in, anonymous or error): requests may already speak for it. */
  let claimed = false;
  /** The access tokens issued to the current identity (emptied by a hand-over): only their 401s are sent again. */
  const issued = new Set<string>();
  let snapshot: SessionSnapshot = { status: "idle", consentRequired: false, identity };
  const listeners = new Set<() => void>();
  let starting: Promise<void> | null = null;
  /** The sign-in or refresh in progress: getToken waits for it, and every 401 shares the same refresh. */
  let inFlight: Promise<unknown> | null = null;
  let refreshing: Promise<string | null> | null = null;

  /**
   * A hand-over to another identity (F02d D3): a new number, unless the current one hasn't settled. That covers the
   * first sign-in, and the later steps of the same hand-over (clear(), then signIn(), then adopt()), so one hand-over
   * changes it once, at its first step: for a refused refresh before telebirr is asked (the previous identity's socket
   * and data go while signing in), for a spent token once telebirr has answered (F05e G1).
   */
  const handOver = () => {
    if (!claimed) return;
    identity += 1;
    claimed = false;
    issued.clear();
  };

  const publish = (next: Omit<SessionSnapshot, "identity">) => {
    if (next.status !== "idle" && next.status !== "signing-in") claimed = true;
    // Nothing a reader sees changed (a token refresh): no new snapshot, nobody re-renders (F02e).
    const candidate: SessionSnapshot = { ...next, identity };
    if (sameSnapshot(candidate, snapshot)) return;
    snapshot = candidate;
    for (const listener of listeners) listener();
  };

  const write = (value: Stored | null) => {
    try {
      const target = storage();
      if (value && !refreshSpent) target?.setItem(SESSION_STORAGE_KEY, JSON.stringify(value));
      else target?.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Blocked storage: the session lives in memory until the page reloads.
    }
  };

  /** `new`: a sign-in or the stored session (maybe someone else); `refresh`: the same user's new tokens. */
  const adopt = (session: Stored, how: "new" | "refresh") => {
    if (how === "new") handOver();
    refreshSpent = false;
    refreshNotBefore = 0;
    tokens = { accessToken: session.accessToken, refreshToken: session.refreshToken };
    issued.add(session.accessToken);
    write(session);
    publish({ status: "signed-in", consentRequired: session.consentRequired });
  };

  const clear = () => {
    handOver();
    tokens = null;
    write(null);
  };

  const fail = (error: SessionSnapshot["error"]) =>
    publish({ status: "error", consentRequired: false, error });

  /**
   * telebirr's code → POST /auth/telebirr, each step bounded; nothing of the session changes here. A new code for
   * every sign-in (a code is used once); it goes into the request body and nowhere else.
   */
  async function askTelebirr(): Promise<SignInAnswer> {
    let bridge: TelebirrBridge;
    try {
      bridge = await loadBridge();
    } catch {
      return "failed";
    }
    if (!bridge.isInTelebirr()) return "anonymous";
    let authCode: string;
    try {
      authCode = await within(
        SESSION_TIMING.authCodeMs,
        () => bridge.getAuthCode(),
        () => new TelebirrError("failed"), // a code that comes later is dropped, never sent
      );
    } catch (error) {
      return error instanceof TelebirrError && error.reason === "unavailable"
        ? "anonymous"
        : "failed";
    }
    try {
      const answer = await within(
        SESSION_TIMING.authRequestMs,
        (signal) => unwrap(authApi.POST("/auth/telebirr", { body: { authCode }, signal })),
        noAnswer,
      );
      return sessionOf(answer) ?? "failed"; // a 2xx without a session isn't one (C1)
    } catch (error) {
      return toProblem(error).code === "NETWORK" ? "offline" : "failed";
    }
  }

  /** What a sign-in's answer makes of the session: the new identity's, none, or the sign-in error. */
  function settle(answer: SignInAnswer): string | null {
    if (typeof answer !== "string") {
      adopt(answer, "new");
      return answer.accessToken;
    }
    clear();
    if (answer === "anonymous") publish({ status: "anonymous", consentRequired: false });
    else fail(answer);
    return null;
  }

  /** A sign-in that hands over as it begins: the page's first, "Try again", and after a refused refresh. */
  async function signIn(): Promise<string | null> {
    handOver();
    publish({ status: "signing-in", consentRequired: false });
    return settle(await askTelebirr());
  }

  const track = <T>(promise: Promise<T>): Promise<T> => {
    inFlight = promise;
    // Both outcomes are handled here; the caller still sees the rejection on `promise` itself.
    const done = () => {
      if (inFlight === promise) inFlight = null;
    };
    promise.then(done, done);
    return promise;
  };

  /** Counts an automatic sign-in if the limit allows one more (G2). */
  function mayAutoSignIn(): boolean {
    const now = performance.now();
    autoSignIns = autoSignIns.filter((at) => now - at < AUTO_SIGN_IN.windowMs);
    if (autoSignIns.length >= AUTO_SIGN_IN.max) return false;
    autoSignIns.push(now);
    return true;
  }

  /** The limit is reached: this session is over, and "Try again" is the user's. */
  function stopAtLimit(): null {
    clear();
    fail("failed");
    return null;
  }

  /** The server refused the refresh: this session is over. Forget it before asking telebirr again (F02d D3). */
  async function replaceRefusedSession(): Promise<string | null> {
    if (!mayAutoSignIn()) return stopAtLimit();
    clear();
    return signIn();
  }

  /**
   * The refresh token is spent, which doesn't end the session (F05e G1): nothing on the screen or the socket changes
   * while telebirr is asked; requests wait (`inFlight`). Its answer is the hand-over, in one publish, so whatever
   * waited gets its own 401 (D9, E6). No answer from the exchange is no answer about the session: the request fails
   * NETWORK (G3 / C10), the token stays spent, and a later request's 401 asks again.
   */
  async function replaceSpentSession(): Promise<string | null> {
    if (!mayAutoSignIn()) return stopAtLimit();
    const answer = await askTelebirr();
    if (answer === "offline") {
      failedRenewals += 1;
      throw noAnswer();
    }
    return settle(answer);
  }

  /**
   * The token to retry with after a 401 for `used`: the current one if a refresh already replaced `used`, else
   * one shared refresh. A refresh refused with a 401 signs in again through telebirr; one that gets no answer throws
   * (the request fails as NETWORK, G3 / C10); any other answer keeps the request's 401. After those two the token is
   * spent unless the answer says it wasn't used (429, 503 with Retry-After), and the next 401 signs in instead of
   * refreshing: that 401 also proves the network is back, so a blip while offline doesn't replace the screen (F05d H2).
   * That sign-in hands over when telebirr has answered (replaceSpentSession); both are limited (AUTO_SIGN_IN).
   */
  function renew(used: string): Promise<string | null> {
    if (tokens && tokens.accessToken !== used) return Promise.resolve(tokens.accessToken);
    // An unused token waits out its Retry-After: until then a 401 comes back as it is.
    if (!refreshing && performance.now() < refreshNotBefore) return Promise.resolve(null);
    refreshing ??= track(refresh()).finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function refresh(): Promise<string | null> {
    const current = tokens;
    if (!current) return null;
    if (refreshSpent) return replaceSpentSession();
    const staysSpent = () => {
      failedRenewals += 1;
      return null;
    };
    // Spent from the moment it is sent: out of storage first, so a reload meanwhile can't send it again.
    refreshSpent = true;
    write(null);
    let problem: ApiProblem;
    try {
      const { data, error, response } = await within(
        SESSION_TIMING.authRequestMs,
        (signal) =>
          authApi.POST("/auth/refresh", { body: { refreshToken: current.refreshToken }, signal }),
        noAnswer,
      );
      if (response.ok) {
        const next = sessionOf(data);
        if (!next) return staysSpent(); // a 2xx without a session may have used it: it stays spent (C1)
        adopt(next, "refresh");
        return next.accessToken;
      }
      problem = toProblem(error, response);
      const waitMs = unusedForMs(problem, response);
      if (waitMs !== null) {
        refreshSpent = false;
        refreshNotBefore = performance.now() + waitMs;
        write({ ...current, consentRequired: snapshot.consentRequired });
        return null;
      }
    } catch (error) {
      const unread = staysSpent(); // it may have been used: no answer, or a body that couldn't be read
      if (toProblem(error).code === "NETWORK") throw error;
      return unread;
    }
    // The contract's only refusal here is the 401 (expired, revoked or reused): this session is over. Forget it
    // before asking telebirr again. Anything else keeps the session for now, with its refresh token spent.
    if (!("status" in problem) || problem.status !== 401) return staysSpent();
    return replaceRefusedSession();
  }

  return {
    start() {
      starting ??= track(
        (async () => {
          const saved = readStored(storage());
          if (saved) return adopt(saved, "new");
          write(null); // a malformed value is discarded
          await signIn();
        })(),
      );
      return starting;
    },

    async getToken() {
      await this.start();
      // Whom the request speaks for: the identity whose token is held now (F02e). If a hand-over happens while it
      // waits (a refused refresh, a spent token's sign-in), it goes out with that token, now refused: its 401 comes
      // back (D9), and the tap is never sent with the next sign-in's token. A request made with no token (signing in)
      // waits for whoever signs in.
      const owner = tokens ? { identity, accessToken: tokens.accessToken } : null;
      while (inFlight) await inFlight.catch(() => undefined);
      if (owner && owner.identity !== identity) return owner.accessToken;
      return tokens?.accessToken ?? null;
    },

    async fetch(request) {
      if (isAuthRequest(request.url)) return send(request);
      const used = bearerOf(request);
      if (!used) return send(request); // a spectator's request: nothing to refresh
      const again = request.clone(); // same method, body and Idempotency-Key
      const failuresBefore = failedRenewals;
      const response = await send(request);
      if (response.status !== 401) return response;
      // Sent again only as the identity it was sent for (F02d): after a hand-over the next sign-in may be someone else,
      // and the request (a join, a bid, consent) was the previous identity's. Its 401 comes back for the screen to show.
      if (!issued.has(used)) return response;
      // Sent before the refresh failed, so it doesn't prove the network is back: only a later request may start the
      // spent token's sign-in (SEC4). One that arrives while a refresh runs shares it.
      if (refreshSpent && !refreshing && failuresBefore !== failedRenewals) return response;
      const token = await renew(used);
      if (!token || !issued.has(used)) return response;
      again.headers.set("Authorization", `Bearer ${token}`);
      return send(again);
    },

    retry() {
      // One sign-in at a time (F02e): a retry while one runs is that sign-in, never a second telebirr code or a
      // second new identity.
      const attempt = snapshot.status === "signing-in" && inFlight ? inFlight : track(signIn());
      return attempt.then(
        () => undefined,
        () => undefined,
      );
    },

    markConsented() {
      if (!tokens) return;
      write({ ...tokens, consentRequired: false });
      publish({ ...snapshot, consentRequired: false });
    },

    requireConsent() {
      if (!tokens || snapshot.consentRequired) return;
      write({ ...tokens, consentRequired: true });
      publish({ ...snapshot, consentRequired: true });
    },

    pending() {
      return (
        inFlight?.then(
          () => undefined,
          () => undefined,
        ) ?? null
      );
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getSnapshot: () => snapshot,
  };
}
