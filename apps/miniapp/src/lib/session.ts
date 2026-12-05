// The signed-in session (TDD §2.1, F02b): telebirr auth code → POST /auth/telebirr → tokens in memory and one
// sessionStorage key (never localStorage, a cookie, the URL or a log). Every API request reads the access token from
// here; a 401 triggers one shared POST /auth/refresh and the request is sent once more, as it was, with the new token.
// Requests wait for a sign-in or refresh in progress, so each of their steps is bounded (SESSION_TIMING), and a refresh
// token that may have been used is never sent again (the contract's Sessions rule, F05d).
import {
  ApiError,
  busyDelayMs,
  rateLimitDelayMs,
  toProblem,
  unwrap,
  type ApiClient,
  type ApiProblem,
} from "@drop/api";
import { TelebirrError, type TelebirrBridge } from "@drop/telebirr";
import { abortOverdue } from "./answer-by";

// The storage keys live in their own module, which the smoke and the e2e import too (F72, F12h review Q3).
import { KEPT_STORAGE_KEY, SESSION_STORAGE_KEY } from "./session-keys";

export { KEPT_STORAGE_KEY, SESSION_STORAGE_KEY };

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
   * Throws at once if `value` isn't a session (nothing changes). Adopted under the cross-tab lock (F70, F63 SEC3), so
   * it never lands in the middle of a refresh: it resolves once adopted (the gate takes the user on then).
   */
  signIn(value: unknown): Promise<void>;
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

/** A message between one browser's tabs (F70, F63 D7): the user logged out of `login` in another tab. */
export interface SessionMessage {
  type: "logout";
  login: string;
}

/** The tabs' channel: a message reaches every other tab of this app, never its own. Anything may arrive on it. */
export interface SessionChannel {
  post(message: SessionMessage): void;
  subscribe(listener: (message: unknown) => void): () => void;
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
  /**
   * Where the refresh token is kept between launches (F63: localStorage). Not used inside telebirr (the bridge signs in
   * at each launch, F63 D6); without it the session lives in this tab only, as before F63.
   */
  keep?: () => Storage | undefined;
  /** One refresh at a time across the browser's tabs (F63 D4: the Web Locks API); without it, this tab alone. */
  lock?: <T>(run: () => Promise<T>) => Promise<T>;
  /**
   * The browser's channel between this app's tabs (F70, F63 D7: `BroadcastChannel`): a log out ends the other tabs of
   * that login at once. Only used while a token is kept; none: they sign out at their next request.
   */
  channel?: SessionChannel | null;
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
  /**
   * `POST /auth/refresh` without an answer → a lost answer (0.13.37): well under the server's 30 s retry window, which
   * counts from its rotation (the contract's 10–15 s), so the one retry still lands inside it (F68).
   */
  refreshRequestMs: 12_000,
  /** The lost-answer retry waits at most this long for the device to come back online (inside the window). */
  refreshOnlineWaitMs: 10_000,
  /** telebirr's `getAuthCode()` without an answer → the sign-in error (the user's decision: time to read a prompt). */
  authCodeMs: 60_000,
} as const;

/**
 * How many `Retry-After` waits the lost-answer retry takes (F68): each one the server's own, never shorter, and at most
 * RATE_LIMIT_MAX_WAIT_S (the app's rule for every write, `rateLimitDelayMs` / `busyDelayMs`).
 */
const RETRY_NOT_USED_WAITS = 2;
/**
 * The last moment after the first send that a lost answer's resend may start (F72, F12h review C2): the server's 30 s
 * retry window counts from its rotation, which comes after the first send, and 2 s are left for the trip. A resend that
 * would go later isn't sent: a 429 stays "not used" (it proved the token unused), a 503 is lost (sign in again).
 */
const RETRY_SEND_BY_MS = 28_000;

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
/** This tab's copy as stored: its refresh token only before F63 or inside telebirr, its login only with a kept token. */
type Copy = {
  accessToken: string;
  refreshToken?: string;
  consentRequired: boolean;
  login?: string;
};
/** The kept refresh token and the login it belongs to (F63 D3). */
type Kept = { refreshToken: string; login: string };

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

/** This tab's copy if it has a shape we write (with or without its refresh token), else null. */
function readCopy(storage: () => Storage | undefined): Copy | null {
  let value: unknown;
  try {
    const raw = storage()?.getItem(SESSION_STORAGE_KEY);
    if (!raw) return null;
    value = JSON.parse(raw);
  } catch {
    return null; // blocked storage, or not JSON
  }
  if (!value || typeof value !== "object") return null;
  const { accessToken, refreshToken, consentRequired, login } = value as Record<string, unknown>;
  if (!isToken(accessToken) || typeof consentRequired !== "boolean") return null;
  if (refreshToken !== undefined && !isToken(refreshToken)) return null;
  if (login !== undefined && (typeof login !== "string" || login === "")) return null;
  return {
    accessToken,
    consentRequired,
    ...(refreshToken ? { refreshToken } : {}),
    ...(login ? { login } : {}),
  };
}

/** A login marker (F63 D3): random, made at each sign-in, kept with its refresh token through every rotation. */
function newLogin(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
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

/**
 * An answer that says nothing about the token (0.13.37's "lost answer", besides no answer at all): a gateway's 5xx
 * without a problem body, or the API's own 500 INTERNAL. It may have used the token.
 */
const refreshAnswerLost = (problem: ApiProblem, response: Response) => {
  const problemJson = /^application\/problem\+json\b/i.test(
    response.headers.get("Content-Type") ?? "",
  );
  if (response.status >= 500 && !problemJson) return true;
  return (
    response.status === 500 &&
    "rawCode" in problem &&
    (problem as { rawCode?: string }).rawCode === "INTERNAL"
  );
};

/** One refresh's outcome, as the contract reads it for the token sent (F68). */
type RefreshAnswer =
  /** A new pair. */
  | { kind: "session"; next: Stored }
  /** A 2xx without a session, or with the token just sent, or a body that couldn't be read: it may have used it (C1). */
  | { kind: "spent" }
  /** The API's 429 RATE_LIMITED or 503 INTERNAL with Retry-After: the token wasn't used. */
  | { kind: "notUsed"; problem: ApiProblem }
  /** 401: expired, revoked or reused. */
  | { kind: "refused" }
  /** No answer or a dropped connection (`network`), a gateway's 5xx or the API's 500 INTERNAL: it may have used it. */
  | { kind: "lost"; network: boolean }
  /** Any other answer: the token may have been used. */
  | { kind: "other" };

/** The device is online, or comes back within `ms` (the `online` event). */
function backOnline(ms: number): Promise<boolean> {
  if (typeof navigator === "undefined" || navigator.onLine !== false) return Promise.resolve(true);
  return new Promise((resolve) => {
    const done = () => {
      clearTimeout(timer);
      window.removeEventListener("online", done);
      resolve(navigator.onLine !== false);
    };
    const timer = setTimeout(done, ms);
    window.addEventListener("online", done);
  });
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A "not used" answer's wait: its `Retry-After` (the API's 429, or its busy 503), at least 1 s (the contract). */
const retryAfterMs = (problem: ApiProblem) =>
  Math.max(1, ("retryAfterS" in problem ? problem.retryAfterS : undefined) ?? 1) * 1000;

const bearerOf = (request: Request) =>
  /^Bearer\s+(\S+)$/.exec(request.headers.get("Authorization") ?? "")?.[1] ?? null;

export function createSession(options: SessionOptions): Session {
  const { authApi, loadBridge, storage, send } = options;
  /**
   * Where a refresh token may be kept between launches (F63): outside telebirr, and only with a cross-tab lock — tabs
   * sharing one token without it could send it twice, and drop-backend's reuse rule would end the login (review SEC2).
   */
  const keep = options.insideTelebirr || !options.lock ? undefined : options.keep;
  /** A storage is there to keep in (a browser; not while prerendering, not a WebView with DOM storage off: null). */
  const keeping = (): boolean => {
    try {
      return keep?.() != null;
    } catch {
      return false; // the getter throws where storage is blocked
    }
  };
  const lock: <T>(run: () => Promise<T>) => Promise<T> = options.lock ?? ((run) => run());
  /** The tabs' channel, only where a token is kept (a login the tabs share; F70). */
  const channel = keep ? (options.channel ?? null) : null;
  /**
   * The login this session's refresh token is kept under (F63 D3), or null: the token lives in this tab (a telebirr
   * sign-in, a storage that refused it, a copy from before F63) as before F63. The one rule for "kept" (review Q1, SEC1).
   */
  let login: string | null = null;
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
  /** A launch refresh answered "not used" (429/503 with Retry-After): Try again not before then (`performance.now()`). */
  let relaunchAt = 0;
  /** Try again's wait for that time: one at a time, and not `inFlight` (nothing else waits on it; review Q3). */
  let relaunching: Promise<void> | null = null;
  /** The launch refresh out now, and whether its login logged out in another tab meanwhile (review SEC3). */
  let launching: { login: string; loggedOut: boolean } | null = null;
  /** Every login another tab logged out of while this page lived: never launched or adopted here (F72, F12h SEC-N2). */
  const loggedOut = new Set<string>();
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

  /** The kept refresh token, if it has the shape we write (F63). */
  const readKept = (): Kept | null => {
    let value: unknown;
    try {
      const raw = keep?.()?.getItem(KEPT_STORAGE_KEY);
      if (!raw) return null;
      value = JSON.parse(raw);
    } catch {
      return null;
    }
    if (!value || typeof value !== "object") return null;
    const { refreshToken, login: owner } = value as Record<string, unknown>;
    return isToken(refreshToken) && typeof owner === "string" && owner !== ""
      ? { refreshToken, login: owner }
      : null;
  };

  /**
   * Keeps a freshly issued refresh token (a sign-in's, a refresh's answer), or removes it; nothing else goes there.
   * Whether it worked: a full or refused storage keeps nothing, and the session then lives in this tab (review Q1).
   */
  const writeKept = (value: Kept | null): boolean => {
    try {
      const target = keep?.();
      if (!target) return false;
      if (value) {
        target.setItem(
          KEPT_STORAGE_KEY,
          JSON.stringify({ refreshToken: value.refreshToken, login: value.login }),
        );
      } else target.removeItem(KEPT_STORAGE_KEY);
      return true;
    } catch {
      return false;
    }
  };

  /** This tab's copy: without the refresh token while one is kept (F63 D2: a reload never sends an older copy). */
  const write = (value: Stored | null) => {
    try {
      const target = storage();
      if (!target) return;
      if (value && !refreshSpent) {
        const copy: Copy =
          login !== null
            ? { accessToken: value.accessToken, consentRequired: value.consentRequired, login }
            : value;
        target.setItem(SESSION_STORAGE_KEY, JSON.stringify(copy));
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

  /**
   * `new`: a sign-in or the stored session (maybe someone else); `refresh`: the same user's new tokens. `keep` says
   * where its refresh token goes (F63): `{ as }` kept under that login (a phone sign-in's new one, a launch's or a
   * refresh's own), `{ restored }` already kept under it (a reload), null in this tab only (telebirr, a pre-F63 copy).
   * A keep that fails leaves it in this tab (review Q1). No path inherits an earlier login (review SEC1).
   */
  const adopt = (
    session: Stored,
    how: "new" | "refresh",
    keepAs: { as: string } | { restored: string } | null,
  ) => {
    if (how === "new") handOver();
    refreshSpent = false;
    tokens = { accessToken: session.accessToken, refreshToken: session.refreshToken };
    issued.add(session.accessToken);
    if (keepAs === null) login = null;
    else if ("restored" in keepAs) login = keepAs.restored;
    else
      login = writeKept({ refreshToken: session.refreshToken, login: keepAs.as })
        ? keepAs.as
        : null;
    write(session);
    publish({ status: "signed-in", consentRequired: session.consentRequired });
  };

  const clear = () => {
    handOver();
    // This login's kept token goes with it; another login's (signed in from another tab) stays (F63 D3).
    if (login !== null && readKept()?.login === login) writeKept(null);
    tokens = null;
    login = null;
    write(null);
  };

  /** A tab copy's session, with the refresh token it goes with. */
  const stored = (copy: Copy, refreshToken: string): Stored => ({
    accessToken: copy.accessToken,
    refreshToken,
    consentRequired: copy.consentRequired,
  });

  /**
   * This tab's copy (a reload): adopted, true; else false (F63). A copy with its own refresh token (telebirr, a storage
   * that refused the kept one, or one stored before F63) lives in this tab, as before F63; a kept copy needs the kept
   * token of its login (gone: logged out elsewhere; another login's: someone else signed in on this phone).
   */
  function restore(): boolean {
    const copy = readCopy(storage);
    if (!copy) return false;
    if (copy.refreshToken) {
      adopt(stored(copy, copy.refreshToken), "new", null);
      return true;
    }
    // A login another tab logged out of while this page lived is never adopted here (F72's rule; F74, F12i SEC-M2).
    if (copy.login && loggedOut.has(copy.login)) return false;
    const kept = copy.login ? readKept() : null;
    if (!kept || kept.login !== copy.login) return false;
    adopt(stored(copy, kept.refreshToken), "new", { restored: kept.login });
    return true;
  }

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
      adopt(answer, "new", null); // a telebirr session is never kept (F63 D6; review SEC1)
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
   * one shared refresh (with the contract's one retry after a lost answer, F68). A refresh refused with a 401 ends the
   * session (sessionEnded: signed out in phase 1, F33a D2); a second lost answer that got none throws (the request
   * fails as NETWORK, G3 / C10); any other answer keeps the request's 401. After those the token is spent unless the
   * answer says it wasn't used (429, 503 with Retry-After), and the next 401 ends the session instead of refreshing:
   * that 401 also proves the network is back, so a blip while offline doesn't replace the screen (F05d H2).
   */
  function renew(used: string): Promise<string | null> {
    if (tokens && tokens.accessToken !== used) return Promise.resolve(tokens.accessToken);
    refreshing ??= track(refresh()).finally(() => {
      refreshing = null;
    });
    return refreshing;
  }

  /**
   * One `POST /auth/refresh` with `token`, within `refreshRequestMs`: on no answer the request is aborted and a late
   * answer is never read (`within`), F68.
   */
  async function refreshOnce(token: string): Promise<RefreshAnswer> {
    try {
      const { data, error, response } = await within(
        SESSION_TIMING.refreshRequestMs,
        (signal) => authApi.POST("/auth/refresh", { body: { refreshToken: token }, signal }),
        noAnswer,
      );
      if (response.ok) {
        const next = sessionOf(data);
        return next && next.refreshToken !== token ? { kind: "session", next } : { kind: "spent" };
      }
      const problem = toProblem(error, response);
      if (refreshNotUsed(problem, response)) return { kind: "notUsed", problem };
      if (response.status === 401) return { kind: "refused" };
      return refreshAnswerLost(problem, response)
        ? { kind: "lost", network: false }
        : { kind: "other" };
    } catch (error) {
      if (toProblem(error).code === "NETWORK") return { kind: "lost", network: true };
      // A body that broke off while it was read (a dropped connection, F68 review C1) is a lost answer too; a body
      // that isn't JSON may have used the token (C1 of F05d): spent.
      const cause = error instanceof ApiError ? (error.cause ?? error) : error;
      return cause instanceof SyntaxError ? { kind: "spent" } : { kind: "lost", network: true };
    }
  }

  /**
   * A refresh with the contract's lost-answer retry (0.13.37, B16g; F68), still under the caller's lock: after a lost
   * answer, once, with the same token, at once (back online, waiting at most `refreshOnlineWaitMs`), keeping the
   * retry's answer. A 429 or 503 with Retry-After on the retry isn't a second loss: it waits the server's time and
   * retries (twice at most, never before that time). Still limited after that: the API's 429 shows the token unused (a
   * used token is never limited, the contract), so it stays "not used"; a 503 can't say, so it is lost. A second lost
   * answer is returned as lost: sign in again. `still`: the session it is for is still this tab's (a logout or a sign-in
   * meanwhile stops it, with the first loss: "not used" only ever says the token is unused).
   */
  async function refreshWithRetry(token: string, still: () => boolean): Promise<RefreshAnswer> {
    const firstSentAt = performance.now();
    const firstSentWall = Date.now();
    /**
     * Whether a send `aheadMs` from now would land past the server's window, by either clock (F74, F12i SEC1/SEC2): the
     * monotonic one (a wall clock can jump), or the wall one (a sleeping phone may not move the monotonic one).
     */
    const late = (aheadMs = 0) =>
      performance.now() - firstSentAt + aheadMs >= RETRY_SEND_BY_MS ||
      Date.now() - firstSentWall + aheadMs >= RETRY_SEND_BY_MS;
    const first = await refreshOnce(token);
    if (first.kind !== "lost" || !still()) return first;
    // Still offline after the wait: the retry isn't sent (it couldn't land); the first loss stands.
    if (!(await backOnline(SESSION_TIMING.refreshOnlineWaitMs))) return first;
    if (!still()) return first;
    // Its timers (the abort, the online wait) ran late in a backgrounded WebView: past the window, the first loss stands.
    if (late()) return first;
    let answer = await refreshOnce(token);
    for (let waits = 0; answer.kind === "notUsed" && waits < RETRY_NOT_USED_WAITS; waits += 1) {
      const busy = new ApiError(answer.problem);
      const delay = rateLimitDelayMs(busy) ?? busyDelayMs(busy);
      if (delay === null) break; // longer than the app waits: never sent before the server's time (review C2)
      if (late(delay)) break; // past the window (F72, F12h C2)
      await sleep(delay);
      if (!still()) return first;
      // A backgrounded WebView runs the timer late: past the window by now, the resend isn't sent (F74, F12i SEC-M3).
      if (late()) break;
      answer = await refreshOnce(token);
    }
    if (answer.kind !== "notUsed") return answer;
    return answer.problem.code === "RATE_LIMITED" ? answer : { kind: "lost", network: false };
  }

  async function refresh(): Promise<string | null> {
    const current = tokens;
    if (!current) return null;
    if (refreshSpent) return sessionEnded();
    return lock(() => refreshWith(current));
  }

  /**
   * One refresh, under the cross-tab lock (F63 D4). While a token is kept, the kept one is sent — another tab may have
   * rotated it since this tab last refreshed — and none at all if it's gone (logged out elsewhere) or another login's
   * (someone signed in from another tab): this tab's session is then over, never adopted from theirs (F63 D3).
   */
  async function refreshWith(current: Tokens): Promise<string | null> {
    // Replaced while the lock was waited for (a sign-in, a logout): nothing to refresh.
    if (tokens !== current) return tokens?.accessToken ?? null;
    let sending = current.refreshToken;
    const keptLogin = login;
    if (keptLogin !== null) {
      const kept = readKept();
      if (!kept || kept.login !== keptLogin) {
        // Another login took the phone: this one's token is let go of, never left alive for 30 days (review C4).
        if (kept) void revoke(current.refreshToken);
        return sessionEnded();
      }
      sending = kept.refreshToken;
      writeKept(null);
    }
    // Spent from the moment it is sent: out of storage first, so a reload meanwhile can't send it again.
    refreshSpent = true;
    write(null);
    const answer = await refreshWithRetry(sending, () => tokens === current);
    // Logged out, or someone signed in, while it ran (F33a): its answer was the previous session's. It never signs
    // back in, and its new refresh token is revoked.
    if (tokens !== current) {
      if (answer.kind === "session") void revoke(answer.next.refreshToken);
      return null;
    }
    switch (answer.kind) {
      case "session": {
        const next = answer.next;
        // Someone signed in on this phone while it ran (their token now kept): this login's new token is let go of.
        if (keptLogin !== null && readKept() !== null) {
          void revoke(next.refreshToken);
          return sessionEnded();
        }
        adopt(next, "refresh", keptLogin !== null ? { as: keptLogin } : null);
        return next.accessToken;
      }
      case "notUsed":
        // The API's 429 / 503 with Retry-After, before any loss: the token wasn't used. Kept as it was.
        refreshSpent = false;
        write({ ...current, consentRequired: snapshot.consentRequired });
        if (keptLogin !== null && readKept() === null) {
          writeKept({ refreshToken: sending, login: keptLogin });
        }
        return null;
      case "refused":
        // The contract's only refusal (expired, revoked or reused): this session is over.
        return sessionEnded();
      case "lost":
        // A second lost answer in a row (or none sent, still offline): the token stays spent and is never sent again;
        // the request fails as the answer did (NETWORK, or its own 401 after a 5xx), and the next 401, which proves the
        // network is back, signs in again (F05d H2, the contract's "a second lost answer means log in again").
        if (answer.network) throw noAnswer();
        return null;
      default:
        // A 2xx that may have used it, or any other answer: the session stays for now, its refresh token spent.
        return null;
    }
  }

  /**
   * A launch with no session in this tab and a kept token (F63 D5): one refresh with the kept token, under the lock,
   * with the contract's one retry after a lost answer (F68). Offline: nothing sent, the token kept, the offline sign-in
   * error. A 401 (expired, revoked, the 90-day cap), or a second lost answer (it may have been used: the contract's
   * rule), signs out with the token gone, no error screen; 429 or 503 with Retry-After didn't use it: kept, the sign-in
   * error with Try again. A sign-in meanwhile (this tab's, or another login kept by another tab) wins: the launch's
   * pair, if one came, is let go of (review SEC2).
   */
  async function launchRefresh(): Promise<void> {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return fail("offline");
    handOver();
    publish({ status: "signing-in", consentRequired: false });
    const signedOut = () => publish({ status: "anonymous", consentRequired: false });
    await lock(async () => {
      // Signed in while this waited for the lock (a phone sign-in in this tab went first): the slot is that sign-in's
      // now, never this launch's to send (review SEC2).
      if (tokens !== null) return;
      const kept = readKept();
      if (!kept) return signedOut(); // another tab's launch spent it, or logged out meanwhile
      // A login logged out in another tab while this waited, re-kept by a third that hadn't heard yet: never launched
      // (F72, F12h SEC-N2). Nothing is sent; the slot is left (its family is revoked, so it fails closed elsewhere).
      if (loggedOut.has(kept.login)) return signedOut();
      writeKept(null); // spent from the moment it is sent
      const run = { login: kept.login, loggedOut: false };
      launching = run;
      try {
        // One refresh with the contract's lost-answer retry (F68): a second loss, a 401 or an answer that may have used
        // it signs out with the token gone; 429 or 503 with Retry-After didn't use it: kept, the sign-in error.
        const answer = await refreshWithRetry(
          kept.refreshToken,
          () => tokens === null && readKept() === null && !run.loggedOut,
        );
        if (run.loggedOut) {
          // That login logged out in another tab while this was out (review SEC3): its answer let go of, never kept.
          if (answer.kind === "session") void revoke(answer.next.refreshToken);
          return signedOut();
        }
        if (tokens !== null || readKept() !== null) {
          // Signed in meanwhile, here (that session stands) or by another tab (another login: this one's is over).
          if (answer.kind === "session") void revoke(answer.next.refreshToken);
          return tokens !== null ? undefined : signedOut();
        }
        if (answer.kind === "session") return adopt(answer.next, "new", { as: kept.login });
        if (answer.kind === "notUsed") {
          writeKept(kept);
          relaunchAt = performance.now() + retryAfterMs(answer.problem);
          return fail("failed");
        }
        signedOut();
      } finally {
        launching = null;
      }
    });
  }

  /**
   * Try again after a launch refresh: not before the server's time when it answered "busy" (429/503 with Retry-After;
   * F70, F63 C2), the button busy meanwhile. Signed in meanwhile (a phone sign-in): nothing to try again.
   */
  async function relaunch(): Promise<void> {
    const wait = relaunchAt - performance.now();
    if (wait > 0) await sleep(wait);
    if (tokens !== null) return;
    return track(launchRefresh());
  }

  /** While a token is kept, its newest copy (another tab may have rotated it since): this login's, never another's. */
  function newestRefreshToken(current: Tokens): string {
    const kept = login !== null ? readKept() : null;
    return kept && kept.login === login ? kept.refreshToken : current.refreshToken;
  }

  // Another tab logged out of this login (F70, F63 D7): this tab signs out now, with no second `/auth/logout` (that tab
  // revoked it). Another login's tabs, and anything else on the channel, change nothing.
  channel?.subscribe((message) => {
    const said = message as Partial<SessionMessage> | null;
    if (said?.type !== "logout" || typeof said.login !== "string") return;
    loggedOut.add(said.login); // a launch still waiting for the lock refuses it (F72, F12h SEC-N2)
    if (launching?.login === said.login) launching.loggedOut = true; // its answer is let go of (review SEC3)
    if (login !== null && said.login === login && tokens) sessionOver();
  });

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
          if (restore()) return;
          // The kept token may be out of the slot for a moment, while another tab's refresh runs: wait for it once,
          // under the lock, before reading this tab as signed out (review C6).
          if (keeping() && readKept() === null) await lock(async () => undefined);
          if (restore()) return;
          write(null); // a malformed value, or a copy whose kept token is gone, is discarded
          if (options.insideTelebirr) {
            await signInWithBridge();
            return;
          }
          // Signed in on an earlier launch (F63): one silent refresh instead of an SMS code.
          if (readKept()) return launchRefresh();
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
      // code or a second new identity (F05e Q5). Outside telebirr with a kept token and no session (a launch refresh
      // that couldn't run, F63 D5): that refresh again.
      const attempt =
        inFlight ??
        (keeping() && !tokens && readKept()
          ? (relaunching ??= relaunch().finally(() => (relaunching = null)))
          : track(signInWithBridge()));
      return attempt.then(
        () => undefined,
        () => undefined,
      );
    },

    signIn(value) {
      const session = sessionOf(value);
      if (!session) throw new Error("not a session");
      // Under the cross-tab lock (F70, F63 SEC3): never in the middle of a refresh, here or in another tab, so the kept
      // slot is never written over by a refresh's answer, nor that answer by this. The login it replaces ends: this tab's
      // own session (a launch refresh that finished first), or, from a tab with none, the login another tab keeps on this
      // phone (F74, F12i SEC-M1; F63 D3: one login kept per phone) — its token revoked and its other tabs told.
      return track(
        lock(async () => {
          // A spent token too: `/auth/logout` ends its whole family, which a refresh with a lost answer may have rotated
          // (review SEC4, as signOut does); it is never sent to `/auth/refresh` again.
          const replacing = tokens
            ? { refreshToken: newestRefreshToken(tokens), login }
            : keeping()
              ? readKept() // another tab's login kept on this phone (F74, F12i SEC-M1)
              : null;
          const replaced = replacing?.refreshToken ?? null;
          const replacedLogin = replacing?.login ?? null;
          adopt(session, "new", keeping() ? { as: newLogin() } : null);
          if (replaced) void revoke(replaced);
          // That login's other tabs sign out now, as after a log out (F72, F12h SEC-N1).
          if (replacedLogin !== null) channel?.post({ type: "logout", login: replacedLogin });
        }),
      );
    },

    async signOut() {
      const current = tokens;
      if (!current) return; // no session here: nothing to forget, no new identity
      const revoking = newestRefreshToken(current);
      const endedLogin = login;
      sessionOver();
      // The other tabs of this login sign out now, not at their next request (F70, F63 D7).
      if (endedLogin !== null) channel?.post({ type: "logout", login: endedLogin });
      // Also a token a refresh may have used (its answer lost, or one in flight): `POST /auth/logout` with a rotated
      // token ends its whole family, so the session that refresh started ends too (the contract's /auth/logout). Never
      // sent to /auth/refresh again (Sessions); a refresh in flight also revokes what it gets back (refresh()).
      await revoke(revoking);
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
