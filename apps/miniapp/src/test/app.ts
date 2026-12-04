// Test helpers for the mini-app (never imported by app code, so never shipped): the app as it boots in one page
// load, against the shared mock API (F02b).
import { MOCK_BASE_URL } from "@drop/api";
import type { MockServer } from "@drop/api/mocks/node";
import type { TelebirrBridge } from "@drop/telebirr";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { createAppApi } from "../lib/api";
import type { SessionChannel } from "../lib/session";

/** sessionStorage for one "tab": a reload is a new app on the same storage. */
export function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  };
}

export interface Sent {
  path: string;
  authorization: string | null;
  /** Every header, `name: value` per line (a token must not hide in any of them). */
  headers: string;
  body: string;
}

/** The app as it boots in one page load: the API client, its session and every request it sent. */
export function bootApp({
  bridge = createMockTelebirr(),
  storage = memoryStorage(),
  delay,
  answer,
  mocked = false,
  insideTelebirr = true,
  keep,
  lock,
  channel = null,
}: {
  bridge?: TelebirrBridge;
  storage?: Storage;
  /** Hold a request (by path) until the promise resolves, after its token was set. */
  delay?: (path: string) => Promise<void> | undefined;
  /**
   * Answer a request here instead of the mock server: only for answers the mock can't give (a status the contract
   * doesn't declare for the operation, or a server answer that differs from the request). Logged in `sent`, never in
   * the mock's log.
   */
  answer?: (path: string, request: Request) => Response | undefined;
  /**
   * The app as the mock build runs it (F26a): what drop-backend hasn't built yet (the contract's marks: `/me/drops`,
   * `/winners`…) is sent to the mock instead of refused as NOT_AVAILABLE_YET (live mode).
   */
  mocked?: boolean;
  /**
   * The mock world (F33a D3): inside the mock telebirr, which signs the user in at start and again in a hand-over.
   * False: phase 1 as a live build runs it (the stored session, else anonymous; a refused refresh signs out).
   */
  insideTelebirr?: boolean;
  /**
   * The browser's localStorage, shared by the tabs of a test (F63: where the refresh token is kept). None: the session
   * lives in this tab only, as before F63.
   */
  keep?: Storage;
  /** The browser's cross-tab lock (F63), shared by the tabs of a test. */
  lock?: <T>(run: () => Promise<T>) => Promise<T>;
  /** This tab's end of the browser's channel between tabs (F70), from a shared one; none by default. */
  channel?: SessionChannel | null;
} = {}) {
  const sent: Sent[] = [];
  const send = async (request: Request) => {
    const path = new URL(request.url).pathname.replace("/v1", "");
    sent.push({
      path,
      authorization: request.headers.get("Authorization"),
      headers: [...request.headers].map(([name, value]) => `${name}: ${value}`).join("\n"),
      body: await request.clone().text(),
    });
    await delay?.(path);
    return answer?.(path, request) ?? globalThis.fetch(request);
  };
  const app = createAppApi({
    baseUrl: MOCK_BASE_URL,
    loadBridge: async () => bridge,
    storage: () => storage,
    send,
    insideTelebirr,
    keep: () => keep,
    ...(lock ? { lock } : {}),
    channel,
    ...(mocked ? { startMocks: () => Promise.resolve() } : {}),
  });
  return { ...app, bridge, storage, sent };
}

/** A problem+json answer, as drop-backend sends one. */
export const problem = (status: number, code: string) =>
  Response.json(
    { type: `https://drop.et/problems/${code.toLowerCase()}`, title: code, status, code },
    {
      status,
      headers: {
        "Content-Type": "application/problem+json",
        ...(status === 429 && { "Retry-After": "1" }), // the contract's 429 always says when
      },
    },
  );

/** Every access token issued so far stops working: the next request answers 401 and the session refreshes. */
export const expireSessions = (mock: MockServer) => {
  mock.db.auth.accessTokensValidFrom = mock.db.counters.session + 1;
};

/** The next request's refresh is refused: a hand-over (F02d), signed in again inside the mock telebirr. */
export const refuseNextRefresh = (mock: MockServer) => {
  expireSessions(mock);
  mock.use("refresh:UNAUTHENTICATED", { once: true });
};

/**
 * A hand-over that leaves the old access token working (F04c): an answer already on its way still succeeds, so only
 * the app can stop what follows it. Boot with `answer`; `handOver` refuses one refresh and signs in again.
 */
export function revocableSession(mock: MockServer) {
  let revoked = false;
  return {
    answer: (path: string): Response | undefined => {
      if (!revoked || path !== "/me") return undefined;
      revoked = false;
      return problem(401, "UNAUTHENTICATED");
    },
    async handOver(app: Pick<ReturnType<typeof bootApp>, "api">) {
      revoked = true;
      mock.use("refresh:UNAUTHENTICATED", { once: true });
      await app.api.GET("/me");
    },
  };
}
