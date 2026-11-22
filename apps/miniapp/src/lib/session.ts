// The signed-in session (TDD §2.1, F02b): telebirr auth code → POST /auth/telebirr → tokens in memory and one
// sessionStorage key (never localStorage, a cookie, the URL or a log). Every API request reads the access token from
// here; a 401 triggers one shared POST /auth/refresh and the request is sent once more, as it was, with the new token.
import { toProblem, unwrap, type ApiClient, type Schemas } from "@drop/api";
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
   * Whom requests and sockets speak for, as a number (F02d). It changes once when a hand-over to another identity
   * begins: a refused refresh, or a sign-in after `anonymous` or `error`. It doesn't change through the first sign-in,
   * a token refresh or consent changes. It is not a user id (the contract's Session has none): any new session that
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

/** A stored session if it has exactly the shape we write, else null. */
function readStored(storage: Storage | undefined): Stored | null {
  let raw: string | null | undefined;
  try {
    raw = storage?.getItem(SESSION_STORAGE_KEY);
  } catch {
    return null;
  }
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (value && typeof value === "object") {
      const { accessToken, refreshToken, consentRequired } = value as Record<string, unknown>;
      if (isToken(accessToken) && isToken(refreshToken) && typeof consentRequired === "boolean") {
        return { accessToken, refreshToken, consentRequired };
      }
    }
  } catch {
    // Not JSON: discarded below.
  }
  return null;
}

const bearerOf = (request: Request) =>
  /^Bearer\s+(\S+)$/.exec(request.headers.get("Authorization") ?? "")?.[1] ?? null;

export function createSession(options: SessionOptions): Session {
  const { authApi, loadBridge, storage, send } = options;
  const authBase = `${options.baseUrl.replace(/\/+$/, "")}/auth/`;
  const isAuthRequest = (url: string) => url.startsWith(authBase);

  let tokens: Tokens | null = null;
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
   * A hand-over to another identity begins (F02d D3): a new number, unless the current one hasn't settled. That covers
   * the first sign-in, and the later steps of the same hand-over (clear(), then signIn(), then adopt()), so one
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
    for (const listener of listeners) listener();
  };

  const write = (value: Stored | null) => {
    try {
      const target = storage();
      if (value) target?.setItem(SESSION_STORAGE_KEY, JSON.stringify(value));
      else target?.removeItem(SESSION_STORAGE_KEY);
    } catch {
      // Blocked storage: the session lives in memory until the page reloads.
    }
  };

  /** `new`: a sign-in or the stored session (maybe someone else); `refresh`: the same user's new tokens. */
  const adopt = (session: Schemas["Session"] | Stored, how: "new" | "refresh") => {
    if (how === "new") handOver();
    tokens = { accessToken: session.accessToken, refreshToken: session.refreshToken };
    issued.add(session.accessToken);
    const stored: Stored = { ...tokens, consentRequired: session.consentRequired };
    write(stored);
    publish({ status: "signed-in", consentRequired: session.consentRequired });
  };

  const clear = () => {
    handOver();
    tokens = null;
    write(null);
  };

  const fail = (error: SessionSnapshot["error"]) =>
    publish({ status: "error", consentRequired: false, error });

  /** A new code for every sign-in (a code is used once); it goes into the request body and nowhere else. */
  async function signIn(): Promise<void> {
    handOver();
    publish({ status: "signing-in", consentRequired: false });
    let bridge: TelebirrBridge;
    try {
      bridge = await loadBridge();
    } catch {
      return fail("failed");
    }
    if (!bridge.isInTelebirr()) {
      clear();
      return publish({ status: "anonymous", consentRequired: false });
    }
    let authCode: string;
    try {
      authCode = await bridge.getAuthCode();
    } catch (error) {
      if (error instanceof TelebirrError && error.reason === "unavailable") {
        clear();
        return publish({ status: "anonymous", consentRequired: false });
      }
      return fail("failed");
    }
    try {
      adopt(await unwrap(authApi.POST("/auth/telebirr", { body: { authCode } })), "new");
    } catch (error) {
      clear();
      fail(toProblem(error).code === "NETWORK" ? "offline" : "failed");
    }
  }

  const track = <T>(promise: Promise<T>): Promise<T> => {
    inFlight = promise;
    // Both outcomes are handled here; the caller still sees the rejection on `promise` itself.
    const settle = () => {
      if (inFlight === promise) inFlight = null;
    };
    promise.then(settle, settle);
    return promise;
  };

  /**
   * The token to retry with after a 401 for `used`: the current one if a refresh already replaced `used`, else
   * one shared refresh. A refresh refused with a 401 signs in again through telebirr; one that gets no answer throws
   * (the request fails as NETWORK, G3); any other answer (429, 5xx) keeps the session and the request keeps its 401.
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
    try {
      const next = await unwrap(
        authApi.POST("/auth/refresh", { body: { refreshToken: current.refreshToken } }),
      );
      adopt(next, "refresh");
      return next.accessToken;
    } catch (error) {
      const problem = toProblem(error);
      if (problem.code === "NETWORK") throw error;
      // The contract's only refusal here is the 401 (expired, revoked or reused): this session is over. Forget it
      // before asking telebirr again. Anything else (rate limit, maintenance) says nothing about the session.
      if (!("status" in problem) || problem.status !== 401) return null;
      clear();
      await signIn();
      return tokens?.accessToken ?? null;
    }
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

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    getSnapshot: () => snapshot,
  };
}
