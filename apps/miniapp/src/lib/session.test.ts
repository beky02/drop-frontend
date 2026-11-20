// F02b AC 2 and AC 3: the session against the shared mock API, through the app's real wiring (createAppApi).
import {
  ApiError,
  MOCK_BASE_URL,
  idempotencyHeader,
  newIdempotencyKey,
  toProblem,
  unwrap,
  type IdempotencyKey,
} from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { createTelebirrBridge, type TelebirrBridge } from "@drop/telebirr";
import { MOCK_AUTH_CODE, createMockTelebirr, type MockTelebirr } from "@drop/telebirr/mock";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createAppApi } from "./api";
import { SESSION_STORAGE_KEY } from "./session";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

/** sessionStorage for one "tab": a reload is a new app on the same storage. */
function memoryStorage(): Storage {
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

interface Sent {
  path: string;
  authorization: string | null;
  body: string;
}

/** The app as it boots in one page load: the API client, its session and every request it sent. */
function boot({
  bridge = createMockTelebirr(),
  storage = memoryStorage(),
  delay,
}: {
  bridge?: TelebirrBridge;
  storage?: Storage;
  /** Hold a request (by path) until the promise resolves, after its token was set. */
  delay?: (path: string) => Promise<void> | undefined;
} = {}) {
  const sent: Sent[] = [];
  const send = async (request: Request) => {
    const path = new URL(request.url).pathname.replace("/v1", "");
    sent.push({
      path,
      authorization: request.headers.get("Authorization"),
      body: await request.clone().text(),
    });
    await delay?.(path);
    return globalThis.fetch(request);
  };
  const app = createAppApi({
    baseUrl: MOCK_BASE_URL,
    loadBridge: async () => bridge,
    storage: () => storage,
    send,
  });
  return { ...app, bridge, storage, sent };
}

const ops = () => mock.log.map((entry) => `${entry.op} ${entry.status}`);
const count = (op: string) => mock.log.filter((entry) => entry.op === op).length;
const expireSessions = () => {
  mock.db.auth.accessTokensValidFrom = mock.db.counters.session + 1;
};
const stored = (storage: Storage) => JSON.parse(storage.getItem(SESSION_STORAGE_KEY) ?? "null");

describe("signing in (AC 2)", () => {
  it("signs in with the bridge's code and sends the access token", async () => {
    const { api, bridge, sent } = boot();
    await expect(unwrap(api.GET("/me"))).resolves.toMatchObject({ handle: "Selam_42" });

    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
    expect(ops()).toEqual(["POST /auth/telebirr 200", "GET /me 200"]);
    expect(sent.map(({ path, authorization }) => [path, authorization])).toEqual([
      ["/auth/telebirr", null],
      ["/me", "Bearer mock-access-1"],
    ]);
    expect(JSON.parse(sent[0]!.body)).toEqual({ authCode: MOCK_AUTH_CODE });
  });

  it("a reload reuses the stored session without a new telebirr code", async () => {
    const first = boot();
    await unwrap(first.api.GET("/me"));

    const reloaded = boot({ storage: first.storage });
    await unwrap(reloaded.api.GET("/wallet"));
    expect((reloaded.bridge as MockTelebirr).calls.getAuthCode).toBe(0);
    expect(count("POST /auth/telebirr")).toBe(1);
    expect(reloaded.sent).toEqual([
      expect.objectContaining({ path: "/wallet", authorization: "Bearer mock-access-1" }),
    ]);
  });

  it("stores the tokens and consent flag under one sessionStorage key, never the auth code", async () => {
    const { api, storage, session } = boot();
    await unwrap(api.GET("/me"));
    expect(storage.length).toBe(1);
    expect(stored(storage)).toEqual({
      accessToken: "mock-access-1",
      refreshToken: "mock-refresh-1",
      consentRequired: false,
    });
    expect(storage.getItem(SESSION_STORAGE_KEY)).not.toContain(MOCK_AUTH_CODE);
    expect(session.getSnapshot()).toEqual({ status: "signed-in", consentRequired: false });
  });

  it.each([
    ["not JSON", "{oops"],
    ["a missing field", JSON.stringify({ accessToken: "a", consentRequired: false })],
    ["a wrong type", JSON.stringify({ accessToken: 1, refreshToken: "r", consentRequired: false })],
    [
      "an empty token",
      JSON.stringify({ accessToken: "", refreshToken: "r", consentRequired: false }),
    ],
  ])("discards a malformed stored session (%s) and signs in again", async (_, value) => {
    const storage = memoryStorage();
    storage.setItem(SESSION_STORAGE_KEY, value);
    const { api, bridge } = boot({ storage });
    await unwrap(api.GET("/me"));
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
    expect(stored(storage)).toMatchObject({ accessToken: "mock-access-1" });
  });

  it("outside telebirr there is no session and no request, and nothing falls back to the mock", async () => {
    const { api, session, storage, sent } = boot({ bridge: createTelebirrBridge(undefined) });
    await expect(session.getToken()).resolves.toBeNull();
    expect(session.getSnapshot()).toEqual({ status: "anonymous", consentRequired: false });
    expect(sent).toEqual([]);

    await unwrap(api.GET("/drops", { params: { query: { status: "live" } } }));
    expect(mock.log.map(({ op, authenticated }) => [op, authenticated])).toEqual([
      ["GET /drops", false],
    ]);
    expect(storage.length).toBe(0);
  });

  it("a first-time user's session says consent is required, and markConsented() clears it (F02c)", async () => {
    mock.db.me.consentVersion = null;
    const { session, storage } = boot();
    await session.start();
    expect(session.getSnapshot()).toEqual({ status: "signed-in", consentRequired: true });
    expect(stored(storage).consentRequired).toBe(true);

    session.markConsented();
    expect(session.getSnapshot().consentRequired).toBe(false);
    expect(stored(storage).consentRequired).toBe(false);
  });
});

describe("a sign-in that fails", () => {
  it("is an error with a retry that asks telebirr for a new code", async () => {
    mock.use("auth:UNAUTHENTICATED", { once: true });
    const { session, bridge } = boot();
    await session.start();
    expect(session.getSnapshot()).toEqual({
      status: "error",
      consentRequired: false,
      error: "failed",
    });
    await expect(session.getToken()).resolves.toBeNull();

    await session.retry();
    expect(session.getSnapshot()).toEqual({ status: "signed-in", consentRequired: false });
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(2);
  });

  it("on the network is the offline error", async () => {
    mock.use("auth:NETWORK", { once: true });
    const { session } = boot();
    await session.start();
    expect(session.getSnapshot()).toMatchObject({ status: "error", error: "offline" });
  });

  it("when the user declines in telebirr is an error too, with the same retry", async () => {
    const bridge = createMockTelebirr({ authOutcome: "cancelled" });
    const { session } = boot({ bridge });
    await session.start();
    expect(session.getSnapshot()).toMatchObject({ status: "error", error: "failed" });
    bridge.authOutcome = null;
    await session.retry();
    expect(session.getSnapshot().status).toBe("signed-in");
  });
});

describe("expired tokens (AC 3)", () => {
  const writes = (api: ReturnType<typeof boot>["api"], keys: IdempotencyKey[]) => [
    api.PATCH("/me/preferences", {
      params: { header: idempotencyHeader(keys[0]!) },
      body: { smsReminders: true },
    }),
    api.PUT("/me/limits", {
      params: { header: idempotencyHeader(keys[1]!) },
      body: { dailyLimitSantim: 20000 },
    }),
    api.POST("/support/cases", {
      params: { header: idempotencyHeader(keys[2]!) },
      body: { category: "OTHER", message: "Hello" },
    }),
  ];

  it("one refresh for any number of parallel 401s, and each request is retried once with its own key", async () => {
    const { api, session, storage } = boot();
    await session.start();
    expireSessions();

    const keys = [newIdempotencyKey(), newIdempotencyKey(), newIdempotencyKey()];
    const results = await Promise.all([api.GET("/me"), api.GET("/wallet"), ...writes(api, keys)]);
    expect(results.map((result) => result.response.ok)).toEqual([true, true, true, true, true]);

    expect(count("POST /auth/refresh")).toBe(1);
    for (const op of ["GET /me", "GET /wallet"]) {
      expect(mock.log.filter((e) => e.op === op).map((e) => e.status)).toEqual([401, 200]);
    }
    const ops = ["PATCH /me/preferences", "PUT /me/limits", "POST /support/cases"];
    ops.forEach((op, i) => {
      const tries = mock.log.filter((entry) => entry.op === op);
      expect(tries.map((entry) => entry.idempotencyKey)).toEqual([keys[i], keys[i]]);
      expect(tries.map((entry) => entry.status)).toEqual([401, expect.any(Number)]);
      expect(tries[1]!.status).toBeLessThan(300);
    });
    expect(mock.db.me.preferences.smsReminders).toBe(true); // the retried body arrived whole
    expect(stored(storage)).toMatchObject({
      accessToken: "mock-access-2",
      refreshToken: "mock-refresh-2",
    });
  });

  it("a 401 that arrives after the refresh finished is retried with the new token, without refreshing again", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let holdWallet = false;
    const { api, session } = boot({
      delay: (path) => (holdWallet && path === "/wallet" ? held : undefined),
    });
    await session.start();
    expireSessions();

    holdWallet = true;
    const slow = api.GET("/wallet"); // sent with the expired token, answered late
    await vi.waitFor(() => expect(mock.log).toHaveLength(1)); // only the sign-in so far
    await unwrap(api.GET("/me")); // 401 → refresh → retried
    expect(count("POST /auth/refresh")).toBe(1);

    holdWallet = false;
    release();
    expect((await slow).response.status).toBe(200);
    expect(count("POST /auth/refresh")).toBe(1);
    expect(mock.log.filter((e) => e.op === "GET /wallet").map((e) => e.status)).toEqual([401, 200]);
  });

  it("a failed refresh clears the stored session and signs in again through telebirr, then retries", async () => {
    const bridge = createMockTelebirr();
    const { api, session, storage } = boot({ bridge });
    await session.start();
    expireSessions();
    mock.use("refresh:UNAUTHENTICATED", { once: true });

    const storedAtSignIn: (string | null)[] = [];
    const getAuthCode = bridge.getAuthCode.bind(bridge);
    bridge.getAuthCode = async () => {
      storedAtSignIn.push(storage.getItem(SESSION_STORAGE_KEY));
      return getAuthCode();
    };

    await expect(unwrap(api.GET("/me"))).resolves.toMatchObject({ handle: "Selam_42" });
    expect(storedAtSignIn).toEqual([null]);
    expect(ops()).toEqual([
      "POST /auth/telebirr 200",
      "GET /me 401",
      "POST /auth/refresh 401",
      "POST /auth/telebirr 200",
      "GET /me 200",
    ]);
    expect(bridge.calls.getAuthCode).toBe(2);
  });

  it("a refresh that fails on the network fails the request as NETWORK and keeps the session", async () => {
    const { api, session, storage, bridge } = boot();
    await session.start();
    expireSessions();
    mock.use("refresh:NETWORK", { once: true });

    const error = await unwrap(api.GET("/me")).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(toProblem(error).code).toBe("NETWORK");
    expect(stored(storage)).toMatchObject({ accessToken: "mock-access-1" });
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
  });

  it("a 401 from /auth/refresh itself never starts another refresh", async () => {
    const { api, session } = boot();
    await session.start();
    const reused = await api.POST("/auth/refresh", { body: { refreshToken: "mock-refresh-0" } });
    expect(reused.response.status).toBe(200);
    const again = await api.POST("/auth/refresh", { body: { refreshToken: "mock-refresh-0" } });
    expect(again.response.status).toBe(401);
    expect(count("POST /auth/refresh")).toBe(2);
    expect(count("POST /auth/telebirr")).toBe(1);
  });

  it("the refresh token is only ever sent in /auth/refresh's body, and no request carries the auth code but sign-in", async () => {
    const { api, session, sent } = boot();
    await session.start();
    expireSessions();
    await unwrap(api.GET("/me"));
    await unwrap(
      api.PATCH("/me/preferences", {
        params: { header: idempotencyHeader(newIdempotencyKey()) },
        body: { locale: "en" },
      }),
    );
    const carrying = (text: string) =>
      sent.filter((r) => `${r.authorization} ${r.body}`.includes(text)).map((r) => r.path);
    expect(carrying("mock-refresh-1")).toEqual(["/auth/refresh"]);
    expect(carrying(MOCK_AUTH_CODE)).toEqual(["/auth/telebirr"]);
  });

  it("a request without a token (a spectator) is never refreshed", async () => {
    const { api } = boot({ bridge: createTelebirrBridge(undefined) });
    mock.db.auth.accessTokensValidFrom = 1;
    await unwrap(api.GET("/drops", { params: { query: { status: "live" } } }));
    expect(count("POST /auth/refresh")).toBe(0);
  });
});
