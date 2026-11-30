// The signed-in session (TDD §2.1, F02b): telebirr auth code → POST /auth/telebirr → tokens in memory and one
// sessionStorage key (never localStorage, a cookie, the URL or a log). Every API request reads the access token from
// here; a 401 triggers one shared POST /auth/refresh and the request is sent once more, as it was, with the new token.
// Requests wait for a sign-in or refresh in progress, so each of their steps is bounded (SESSION_TIMING), and a refresh
// token that may have been used is never sent again (the contract's Sessions rule, F05d).
import { ApiError, toProblem, unwrap, type ApiClient, type ApiProblem } from "@drop/api";
import { TelebirrError, type TelebirrBridge } from "@drop/telebirr";
import { abortOverdue } from "./answer-by";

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
   * Whom requests and sockets speak for, as a number (F02d). It changes once when a hand-over to another identity
   * begins: a refused refresh, or a sign-in after `anonymous` or `error`. It doesn't change through the first sign-in,
   * a token refresh or consent changes. It is not a user id (the contract's Session has none): any new session that
   * isn't a refresh may be someone else. The live socket and the user's cached data follow it (live.tsx,
   * query-client.ts).
   */
  identity: number;
}

export interface Session {
  /**
   * Starts the session once: the stored one, else none (`anonymous`: phase 1 signs in with the phone, F33). Inside the
   * mock telebirr it signs in through it instead (`insideTelebirr`). Later calls return the same promise.
   */
  start(): Promise<void>;
  /**
   * A session the phone login got (verify's SIGNED_IN, signup's 201; F33b/F33c): stored, and a new identity (F02d).
   * Throws if `value` isn't a session (nothing changes).
   */
  signIn(value: unknown): void;
  /**
   * Log out (F33): this tab forgets the session at once — the stored tokens, the previous user's data (a new identity),
   * signed out — then `POST /auth/logout` with the refresh token, bounded; a refusal or no answer changes nothing more.
   * Resolves once the logout request has ended.
   */
  signOut(): Promise<void>;
  /** A1's telebirr button (`flags.telebirrLogin`): a sign-in with a new telebirr code. Never rejects. */
  signInWithTelebirr(): Promise<void>;
  /** The access token for a request; waits for a sign-in or refresh in progress. Null without a session. */
  getToken(): Promise<string | null>;
  /** The API client's fetch: on a 401, one shared refresh, then the same request once more with the new token. */
  fetch(request: Request): Promise<Response>;
  /**
   * After a failed telebirr sign-in ("Try again"): sign in again with a new code. While a sign-in or a refresh runs it
   * is that one: no second code, no second identity (F02e, F05e Q5). Never rejects.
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
  /**
   * Calls `began` each time a sign-in or refresh is in flight, when `pending()` already has it; returns the
   * unsubscribe. It publishes nothing (F05f: the ticket's timeout stops then, however short the work).
   */
  onWork(began: () => void): () => void;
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
  /**
   * The mock world's (a mock build and the tests: a user inside the mock telebirr, F33a D3): the session signs in
   * through the bridge by itself, at start without a stored session and when a refresh is refused (a hand-over in one
   * step, limited by AUTO_SIGN_IN). A live phase-1 build never does: it starts anonymous, a refused refresh signs out,
   * and the phone login signs in (F33a D2).
   */
  insideTelebirr?: boolean;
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
 * Inside telebirr (`insideTelebirr`), the session asks telebirr by itself at most `max` times in `windowMs` (by
 * `performance.now()`): after that, the sign-in error and "Try again" (a server that keeps refusing never loops).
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

/** Non-empty visible ASCII: anything else can't be sent as a bearer (F05e review). */
const isToken = (value: unknown): value is string =>
  typeof value === "string" && /^[\x21-\x7E]+$/.test(value);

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
function readStored(storage: () => Storage | undefined): Stored | null {
  let raw: string | null | undefined;
  try {
    raw = storage()?.getItem(SESSION_STORAGE_KEY); // the getter throws where storage is blocked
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
 * A sign-in step that got no answer at all: the network's when the device says it is offline (G3, F43c), else the
 * sign-in error. Only where nothing answered: a server's or the user's answer is never the network's.
 */
const unansweredSignIn = (): "offline" | "failed" =>
  typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "failed";

/**
 * The only failed refreshes that didn't use the token, by status, code and media type: the API's own problem+json 429
 * RATE_LIMITED and 503 INTERNAL with Retry-After (contract Sessions).
 */
const refreshNotUsed = (problem: ApiProblem, response: Response) =>
  /^application\/problem\+json\b/i.test(response.headers.get("Content-Type") ?? "") &&
  ((response.status === 429 && problem.code === "RATE_LIMITED") ||
    // `retryAfterS` is only ever on the busy answer (toProblem: 503 INTERNAL).
    (response.status === 503 && problem.code === "UNKNOWN" && problem.retryAfterS !== undefined));

const bearerOf = (request: Request) =>
  /^Bearer\s+(\S+)$/.exec(request.headers.get("Authorization") ?? "")?.[1] ?? null;

export function createSession(options: SessionOptions): Session {
  const { authApi, loadBridge, storage, send } = options;
  const authBase = `${options.baseUrl.replace(/\/+$/, "")}/auth/`;
  const isAuthRequest = (url: string) => url.startsWith(authBase);

  let tokens: Tokens | null = null;
  /**
   * The refresh token in `tokens` was sent and may have been used (F05d H2): it is never sent again and never stored,
   * so a reload can't send it either. The next 401 ends the session instead (sessionEnded).
   */
  let refreshSpent = false;
  /** When the session last asked telebirr by itself (`performance.now()`), within AUTO_SIGN_IN's window. */
  let autoSignIns: number[] = [];
  let identity = 0;
  /** The current identity has settled (signed-in, anonymous or error): requests may already speak for it. */
  let claimed = false;
  /** The access tokens issued to the current identity (emptied by a hand-over): only their 401s are sent again. */
  const issued = new Set<string>();
  let snapshot: SessionSnapshot = { status: "idle", consentRequired: false, identity };
  const listeners = new Set<() => void>();
  const workListeners = new Set<() => void>();
  let starting: Promise<void> | null = null;
  /** The sign-in or refresh in progress: getToken waits for it, and every 401 shares the same refresh. */
  let inFlight: Promise<unknown> | null = null;
  let refreshing: Promise<string | null> | null = null;

  /**
   * A hand-over to another identity begins (F02d D3): a new number, unless the current one hasn't settled. That covers
   * the first sign-in, and the later steps of the same hand-over (clear(), then a sign-in, then adopt()), so one
   * hand-over changes it once, at its start: the previous identity's socket and data go while signing in.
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
    for (const listener of listeners) {
      try {
        listener();
      } catch (error) {
        // One reader's bug mustn't keep the others on the old snapshot (F05e Q6).
        console.error(`[session] a listener failed (${(error as Error)?.name})`);
      }
    }
  };

  const write = (value: Stored | null) => {
    try {
      const target = storage();
      if (!target) return;
      if (value && !refreshSpent) {
        target.setItem(SESSION_STORAGE_KEY, JSON.stringify(value));
        return;
      }
      try {
        target.removeItem(SESSION_STORAGE_KEY);
      } catch {
        // Refused alone: overwritten below (as tab-store.ts does).
      }
      // Still there: a reload would send a spent token again. An empty value reads as none.
      if (target.getItem(SESSION_STORAGE_KEY)) target.setItem(SESSION_STORAGE_KEY, "");
    } catch {
      // Blocked storage: the session lives in memory until the page reloads.
    }
  };

  /** `new`: a sign-in or the stored session (maybe someone else); `refresh`: the same user's new tokens. */
  const adopt = (session: Stored, how: "new" | "refresh") => {
    if (how === "new") handOver();
    refreshSpent = false;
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
      return unansweredSignIn(); // a mock build's lazy chunk that didn't load (F43c)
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
      if (error instanceof TelebirrError && error.reason === "unavailable") return "anonymous";
      // The user who declined answered; a code that failed or never came is the network's while offline (F43c).
      return error instanceof TelebirrError && error.reason === "cancelled"
        ? "failed"
        : unansweredSignIn();
    }
    try {
      const answer = await within(
        SESSION_TIMING.authRequestMs,
        (signal) => unwrap(authApi.POST("/auth/telebirr", { body: { authCode }, signal })),
        noAnswer,
      );
      return sessionOf(answer) ?? "failed"; // a 2xx without a session isn't one (C1)
    } catch (error) {
      const problem = toProblem(error);
      if (problem.code === "NETWORK") return "offline";
      // UNKNOWN with no status: the client failed before or while reading an answer (a mock build's mocks that didn't
      // start, F43c; a 2xx body that couldn't be read). Never a refusal, which always carries its status.
      if (problem.code === "UNKNOWN" && problem.status === undefined) return unansweredSignIn();
      return "failed";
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

  /** A telebirr sign-in that hands over as it begins: A1's button, "Try again", the mock world's first. */
  async function signInWithBridge(): Promise<string | null> {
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
    for (const began of workListeners) {
      try {
        began();
      } catch (error) {
        // Never into track(): renew() wouldn't have its single flight, and the next 401 would hand over.
        console.error(`[session] a work listener failed (${(error as Error)?.name})`);
      }
    }
    return promise;
  };

  /** Signed out, as a new identity: Log out, and a session that ended in phase 1 (F33a). */
  function sessionOver(): null {
    clear();
    publish({ status: "anonymous", consentRequired: false });
    return null;
  }

  function mayAutoSignIn(): boolean {
    const now = performance.now();
    autoSignIns = autoSignIns.filter((at) => now - at < AUTO_SIGN_IN.windowMs);
    if (autoSignIns.length >= AUTO_SIGN_IN.max) return false;
    autoSignIns.push(now);
    return true;
  }

  /**
   * This session is over (a refused refresh, or a 401 with the refresh token spent). Phase 1 signs out: a protected page
   * then sends the user to `/welcome?next=` (F33a D2). Inside the mock telebirr it signs in again in the same hand-over,
   * within AUTO_SIGN_IN, else the sign-in error.
   */
  async function sessionEnded(): Promise<string | null> {
    if (!options.insideTelebirr) return sessionOver();
    clear();
    if (mayAutoSignIn()) return signInWithBridge();
    fail("failed");
    return null;
  }

  /**
   * The token to retry with after a 401 for `used`: the current one if a refresh already replaced `used`, else
   * one shared refresh. A refresh refused with a 401 ends the session (sessionEnded: signed out in phase 1, F33a D2); one that gets no answer
   * throws (the request fails as NETWORK, G3 / C10); any other answer keeps the request's 401. After those two the token
   * is spent unless the answer says it wasn't used (429, 503 with Retry-After), and the next 401 ends the session instead
   * of refreshing: that 401 also proves the network is back, so a blip while offline doesn't replace the screen (F05d H2).
   */
  function renew(used: string): Promise<string | null> {
    if (tokens && tokens.accessToken !== used) return Promise.resolve(tokens.accessToken);
    refreshing ??= track(refresh()).finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  async function refresh(): Promise<string | null> {
    const current = tokens;
    if (!current) return null;
    if (refreshSpent) return sessionEnded();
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
      const next = response.ok ? sessionOf(data) : null;
      // Logged out, or someone signed in, while it ran (F33a): its answer was the previous session's. It never signs
      // back in, and its new refresh token is revoked.
      if (tokens !== current) {
        if (next && next.refreshToken !== current.refreshToken) void revoke(next.refreshToken);
        return null;
      }
      if (response.ok) {
        // A 2xx without a session, or with the single-use token just sent, may have used it: it stays spent (C1).
        if (!next || next.refreshToken === current.refreshToken) return null;
        adopt(next, "refresh");
        return next.accessToken;
      }
      problem = toProblem(error, response);
      if (refreshNotUsed(problem, response)) {
        refreshSpent = false;
        write({ ...current, consentRequired: snapshot.consentRequired });
        return null;
      }
    } catch (error) {
      if (tokens !== current) return null; // the session it was for is over (F33a)
      if (toProblem(error).code === "NETWORK") throw error; // it may have been used: it stays spent
      return null; // a body that couldn't be read: the same
    }
    // The contract's only refusal here is the 401 (expired, revoked or reused): this session is over. Anything else
    // keeps the session for now, with its refresh token spent.
    if (!("status" in problem) || problem.status !== 401) return null;
    return sessionEnded();
  }

  /** `POST /auth/logout`, bounded; whatever it answers, or none, changes nothing here. */
  async function revoke(refreshToken: string): Promise<void> {
    try {
      await within(
        SESSION_TIMING.authRequestMs,
        (signal) => authApi.POST("/auth/logout", { body: { refreshToken }, signal }),
        noAnswer,
      );
    } catch {
      // No answer: this tab has signed out all the same; the server lets the token expire.
    }
  }

  return {
    start() {
      starting ??= track(
        (async () => {
          const saved = readStored(storage);
          if (saved) return adopt(saved, "new");
          write(null); // a malformed value is discarded
          if (options.insideTelebirr) {
            await signInWithBridge();
            return;
          }
          publish({ status: "anonymous", consentRequired: false });
        })(),
      );
      return starting;
    },

    async getToken() {
      await this.start();
      // Whom the request speaks for: the identity whose token is held now (F02e). If a hand-over happens while it
      // waits (a refused refresh), it goes out with that token, now refused: its 401 comes back (D9), and the tap is
      // never sent with the next sign-in's token. A request made with no token (signing in) waits for whoever signs in.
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
      const response = await send(request);
      if (response.status !== 401) return response;
      // Sent again only as the identity it was sent for (F02d): after a hand-over the next sign-in may be someone else,
      // and the request (a join, a bid, consent) was the previous identity's. Its 401 comes back for the screen to show.
      if (!issued.has(used)) return response;
      const token = await renew(used);
      if (!token || !issued.has(used)) return response;
      // Its caller gave up meanwhile (a deadline): never sent late (F04e A2). A deadline whose timer a hidden page
      // throttled is checked on its own clock first (F04f SEC1).
      abortOverdue();
      if (request.signal.aborted) {
        throw request.signal.reason ?? new DOMException("The request was aborted", "AbortError");
      }
      // With the original signal: `clone()` may not carry it, and an abort must still cancel the resend (F04f SEC2).
      const resend = new Request(again, { signal: request.signal });
      resend.headers.set("Authorization", `Bearer ${token}`);
      return send(resend);
    },

    retry() {
      // One sign-in at a time (F02e): a retry while a sign-in or a refresh runs is that one, never a second telebirr
      // code or a second new identity (F05e Q5).
      const attempt = inFlight ?? track(signInWithBridge());
      return attempt.then(
        () => undefined,
        () => undefined,
      );
    },

    signIn(value) {
      const session = sessionOf(value);
      if (!session) throw new Error("not a session");
      adopt(session, "new");
    },

    async signOut() {
      const current = tokens;
      if (!current) return; // no session here: nothing to forget, no new identity
      sessionOver();
      // Also a token a refresh may have used (its answer lost, or one in flight): `POST /auth/logout` with a rotated
      // token ends its whole family, so the session that refresh started ends too (the contract's /auth/logout). Never
      // sent to /auth/refresh again (Sessions); a refresh in flight also revokes what it gets back (refresh()).
      await revoke(current.refreshToken);
    },

    signInWithTelebirr() {
      // A1's button: the sign-in already running, else a new one. Never a refresh in flight: after a logout it was the
      // previous session's (F33 review Q15).
      const attempt =
        inFlight && snapshot.status === "signing-in" ? inFlight : track(signInWithBridge());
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

    onWork(began) {
      workListeners.add(began);
      return () => workListeners.delete(began);
    },

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getSnapshot: () => snapshot,
  };
}
