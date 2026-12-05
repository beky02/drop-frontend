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
import { createTelebirrBridge } from "@drop/telebirr";
import { MOCK_AUTH_CODE, createMockTelebirr, type MockTelebirr } from "@drop/telebirr/mock";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { FIXTURE_IDS } from "@drop/api/mocks";
import {
  bootApp as boot,
  expireSessions as expire,
  memoryStorage,
  problem,
  refuseNextRefresh as refuse,
} from "../test/app";
import { answerBy, deadlineIn } from "./answer-by";
import { createAppApi } from "./api";
import {
  KEPT_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  SESSION_TIMING,
  type Session,
  type SessionChannel,
} from "./session";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  vi.restoreAllMocks();
});
afterAll(() => mock.close());

const ops = () => mock.log.map((entry) => `${entry.op} ${entry.status}`);
const count = (op: string) => mock.log.filter((entry) => entry.op === op).length;
const expireSessions = () => expire(mock);
/**
 * A refresh's answer and its one lost-answer retry (0.13.37, F68) both get no answer: the token is spent, as one lost
 * answer spent it before F68.
 */
const loseRefreshTwice = () => {
  mock.use("refresh:NETWORK", { once: true });
  mock.use("refresh:NETWORK", { once: true });
};
/** "Briefly busy": the contract's 503 that didn't use a refresh token. */
const busy = () =>
  Response.json(
    { type: "https://drop.et/problems/internal", title: "INTERNAL", status: 503, code: "INTERNAL" },
    { status: 503, headers: { "Content-Type": "application/problem+json", "Retry-After": "2" } },
  );
/** An answer the mock can't give: any status, body and media type. */
const raw = (
  status: number,
  body: string | null,
  contentType = "application/json",
  headers: Record<string, string> = {},
) => new Response(body, { status, headers: { "Content-Type": contentType, ...headers } });
/** A problem's body under any status and media type. */
const coded = (status: number, code: string) =>
  JSON.stringify({ type: "about:blank", title: code, status, code });
/** `performance.now()`, moved by the test. */
function monotonicClock() {
  let at = 50_000;
  vi.spyOn(performance, "now").mockImplementation(() => at);
  return { advance: (ms: number) => (at += ms) };
}
const session200 = { accessToken: "a", refreshToken: "r", expiresIn: 900, consentRequired: false };
/** 2xx bodies that aren't a session (C1). */
const NOT_A_SESSION: [string, () => Response][] = [
  ["204", () => new Response(null, { status: 204 })],
  ["with an empty body", () => raw(200, "")],
  ["with Content-Length 0", () => raw(200, "", "application/json", { "Content-Length": "0" })],
  ["null", () => raw(200, "null")],
  ["{}", () => raw(200, "{}")],
  ["a string", () => raw(200, '"ok"')],
  ["an array", () => raw(200, "[]")],
  ["that isn't JSON", () => raw(200, "<html>")],
  ["with a blank access token", () => Response.json({ ...session200, accessToken: " " })],
  ["with a space in the token", () => Response.json({ ...session200, accessToken: "a b" })],
  ["with a newline in the token", () => Response.json({ ...session200, accessToken: "a\nb" })],
  ["without an access token", () => Response.json({ ...session200, accessToken: undefined })],
  ["with a numeric access token", () => Response.json({ ...session200, accessToken: 1 })],
  ["with an empty refresh token", () => Response.json({ ...session200, refreshToken: "" })],
  [
    "with consentRequired as text",
    () => Response.json({ ...session200, consentRequired: "false" }),
  ],
];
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
    expect(session.getSnapshot()).toEqual({
      status: "signed-in",
      consentRequired: false,
      identity: 0,
    });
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
    expect(session.getSnapshot()).toEqual({
      status: "anonymous",
      consentRequired: false,
      identity: 0,
    });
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
    expect(session.getSnapshot()).toEqual({
      status: "signed-in",
      consentRequired: true,
      identity: 0,
    });
    expect(stored(storage).consentRequired).toBe(true);

    session.markConsented();
    expect(session.getSnapshot().consentRequired).toBe(false);
    expect(stored(storage).consentRequired).toBe(false);
  });

  it("requireConsent() stores and publishes consentRequired, so a reload still asks for consent (F02c)", async () => {
    const { session, storage } = boot();
    await session.start();
    expect(session.getSnapshot()).toEqual({
      status: "signed-in",
      consentRequired: false,
      identity: 0,
    });
    const seen: boolean[] = [];
    session.subscribe(() => seen.push(session.getSnapshot().consentRequired));

    session.requireConsent();
    expect(session.getSnapshot()).toEqual({
      status: "signed-in",
      consentRequired: true,
      identity: 0,
    });
    expect(stored(storage).consentRequired).toBe(true);
    expect(seen).toEqual([true]);

    session.requireConsent(); // already required: nothing to publish
    expect(seen).toEqual([true]);
  });

  it("requireConsent() without a session does nothing", async () => {
    const { session, storage } = boot({ bridge: createTelebirrBridge(undefined) });
    await session.start();
    session.requireConsent();
    expect(session.getSnapshot()).toEqual({
      status: "anonymous",
      consentRequired: false,
      identity: 0,
    });
    expect(storage.length).toBe(0);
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
      identity: 0,
    });
    await expect(session.getToken()).resolves.toBeNull();

    await session.retry();
    // A sign-in after the error: maybe someone else (F02d).
    expect(session.getSnapshot()).toEqual({
      status: "signed-in",
      consentRequired: false,
      identity: 1,
    });
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(2);
  });

  it.each(NOT_A_SESSION)(
    "an exchange answered 2xx %s is the sign-in error: nothing is stored (C1)",
    async (_, answer) => {
      const { session, storage } = boot({
        answer: (path) => (path === "/auth/telebirr" ? answer() : undefined),
      });
      await session.start();
      expect(session.getSnapshot()).toEqual({
        status: "error",
        consentRequired: false,
        error: "failed",
        identity: 0,
      });
      expect(storage.length).toBe(0);
      await expect(session.getToken()).resolves.toBeNull();
    },
  );

  it("on the network is the offline error", async () => {
    mock.use("auth:NETWORK", { once: true });
    const { session } = boot();
    await session.start();
    expect(session.getSnapshot()).toMatchObject({ status: "error", error: "offline" });
  });

  describe("with no answer while the device is offline (F43c AC 2)", () => {
    let online = true;
    const deviceOnline = (value: boolean) => {
      online = value;
      Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
    };
    afterEach(() => {
      delete (navigator as { onLine?: boolean }).onLine;
    });
    const chunkFailed = () => new TypeError("Failed to fetch dynamically imported module");
    /**
     * The app as a mock build loads it: the bridge, and the mocks the requests wait for, each failing the first
     * `failures` times (their lazy chunk, offline).
     */
    const bootWithBridge = (failures: number, { mocks = 0 }: { mocks?: number } = {}) => {
      let loads = 0;
      let starts = 0;
      return createAppApi({
        baseUrl: MOCK_BASE_URL,
        loadBridge: async () => {
          if (loads++ < failures) throw chunkFailed();
          return createMockTelebirr();
        },
        startMocks: async () => {
          if (starts++ < mocks) throw chunkFailed();
        },
        storage: () => memoryStorage(),
        send: (request) => globalThis.fetch(request),
        insideTelebirr: true,
      });
    };

    it("the bridge that didn't load: the offline state, and the retry signs in once it loads", async () => {
      deviceOnline(false);
      const { session } = bootWithBridge(1);
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "offline" });
      deviceOnline(true);
      await session.retry();
      expect(session.getSnapshot().status).toBe("signed-in");
    });

    it("the mocks the sign-in's request waits for didn't start (no request sent): the offline state, then a retry signs in", async () => {
      deviceOnline(false);
      const { session } = bootWithBridge(0, { mocks: 1 });
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "offline" });
      deviceOnline(true);
      await session.retry();
      expect(session.getSnapshot().status).toBe("signed-in");
    });

    it("the same while online: still the sign-in error", async () => {
      deviceOnline(true);
      const { session } = bootWithBridge(0, { mocks: 1 });
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "failed" });
    });

    it("Try again while still offline: the offline state again, never the sign-in error", async () => {
      deviceOnline(false);
      const { session } = bootWithBridge(2);
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "offline" });
      await session.retry();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "offline" });
    });

    it("the bridge that didn't load while online: still the sign-in error", async () => {
      deviceOnline(true);
      const { session } = bootWithBridge(1);
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "failed" });
    });

    it("telebirr's code that failed: the offline state", async () => {
      deviceOnline(false);
      const { session } = boot({ bridge: createMockTelebirr({ authOutcome: "failed" }) });
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "offline" });
    });

    it("telebirr's code that failed while online: still the sign-in error", async () => {
      deviceOnline(true);
      const { session } = boot({ bridge: createMockTelebirr({ authOutcome: "failed" }) });
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "failed" });
    });

    it("the user declining in telebirr: still the sign-in error (the user's answer, not the network's)", async () => {
      deviceOnline(false);
      const { session } = boot({ bridge: createMockTelebirr({ authOutcome: "cancelled" }) });
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "failed" });
    });

    it("a gateway's page with no contract code (an answer, its status): still the sign-in error", async () => {
      deviceOnline(false);
      const { session } = boot({
        answer: (path) =>
          path === "/auth/telebirr"
            ? new Response("<html>Bad gateway</html>", {
                status: 502,
                headers: { "Content-Type": "text/html" },
              })
            : undefined,
      });
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "failed" });
    });

    it("the server's refusal: still the sign-in error, whatever the device says (an answer came)", async () => {
      deviceOnline(false);
      mock.use("auth:UNAUTHENTICATED", { once: true });
      const { session } = boot();
      await session.start();
      expect(session.getSnapshot()).toMatchObject({ status: "error", error: "failed" });
    });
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
    // `PUT /me/limits` is one of the writes: the mock writes it only with safer play on (0.13.23, B20c).
    mock.db.config.flags.saferPlay = true;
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
    const { api, session, sent } = boot({
      delay: (path) => (holdWallet && path === "/wallet" ? held : undefined),
    });
    await session.start();
    expireSessions();

    holdWallet = true;
    const slow = api.GET("/wallet"); // sent with the expired token, answered late
    await vi.waitFor(() =>
      expect(sent).toContainEqual(
        expect.objectContaining({ path: "/wallet", authorization: "Bearer mock-access-1" }),
      ),
    );
    await unwrap(api.GET("/me")); // 401 → refresh → retried
    expect(count("POST /auth/refresh")).toBe(1);

    holdWallet = false;
    release();
    expect((await slow).response.status).toBe(200);
    expect(count("POST /auth/refresh")).toBe(1);
    expect(mock.log.filter((e) => e.op === "GET /wallet").map((e) => e.status)).toEqual([401, 200]);
  });

  it("a failed refresh clears the stored session and signs in again through telebirr; the request isn't sent again for the new sign-in (F02d)", async () => {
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

    // The next sign-in may be someone else: the request was the previous identity's, so its 401 comes back.
    expect((await api.GET("/me")).response.status).toBe(401);
    expect(storedAtSignIn).toEqual([null]);
    expect(ops()).toEqual([
      "POST /auth/telebirr 200",
      "GET /me 401",
      "POST /auth/refresh 401",
      "POST /auth/telebirr 200",
    ]);
    await expect(unwrap(api.GET("/me"))).resolves.toMatchObject({ handle: "Selam_42" });
    expect(bridge.calls.getAuthCode).toBe(2);
  });

  it("a refresh that fails on the network fails the request as NETWORK and stays signed in; the token is spent (F05d)", async () => {
    const { api, session, storage, bridge } = boot();
    await session.start();
    expireSessions();
    loseRefreshTwice(); // the answer and its one retry (0.13.37) both lost

    const error = await unwrap(api.GET("/me")).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(toProblem(error).code).toBe("NETWORK");
    expect(session.getSnapshot().status).toBe("signed-in"); // a blip doesn't replace the screen
    expect(stored(storage)).toBeNull(); // the token may have been used: a reload mustn't send it again
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
  });

  it("a 401 whose deadline aborted it during the refresh is never sent again (F04e A2)", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const { api, session, sent } = boot({
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
    });
    await session.start();
    expireSessions();
    const deadline = new AbortController();
    const wallet = api.GET("/wallet", { signal: deadline.signal });
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    deadline.abort(); // the caller's deadline, while its 401 waits for the refresh
    release();
    await expect(wallet).rejects.toMatchObject({ problem: { code: "NETWORK" } });
    expect(sent.filter((r) => r.path === "/wallet")).toHaveLength(1);
    expect(count("POST /auth/refresh")).toBe(1);
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
  });

  it("a 401 from /auth/refresh itself never starts another refresh", async () => {
    const { api, session } = boot();
    await session.start();
    // The session's own refresh token, sent again through the app's client after the token its rotation issued was
    // used (so not 0.13.37's one lost-answer retry): the reuse answers 401.
    const reused = await api.POST("/auth/refresh", { body: { refreshToken: "mock-refresh-1" } });
    expect(reused.response.status).toBe(200);
    const issued = await api.POST("/auth/refresh", { body: { refreshToken: "mock-refresh-2" } });
    expect(issued.response.status).toBe(200);
    const again = await api.POST("/auth/refresh", { body: { refreshToken: "mock-refresh-1" } });
    expect(again.response.status).toBe(401);
    expect(count("POST /auth/refresh")).toBe(3);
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
      sent.filter((r) => `${r.headers}\n${r.body}`.includes(text)).map((r) => r.path);
    expect(carrying("mock-refresh-1")).toEqual(["/auth/refresh"]);
    expect(carrying(MOCK_AUTH_CODE)).toEqual(["/auth/telebirr"]);
  });

  it("a request without a token (a spectator) is never refreshed: its 401 comes back as it is", async () => {
    const { api, sent } = boot({
      bridge: createTelebirrBridge(undefined),
      answer: (path) => (path === "/drops" ? problem(401, "UNAUTHENTICATED") : undefined),
    });
    const result = await api.GET("/drops", { params: { query: { status: "live" } } });
    expect(result.response.status).toBe(401);
    expect(sent.map((r) => r.path)).toEqual(["/drops"]);
  });

  it("a request that went out without a token is never retried with one, even while signed in", async () => {
    const { session, sent } = boot({
      answer: (path) => (path === "/drops" ? problem(401, "UNAUTHENTICATED") : undefined),
    });
    await session.start();
    const response = await session.fetch(new Request(`${MOCK_BASE_URL}/drops?status=live`));
    expect(response.status).toBe(401);
    expect(sent.map((r) => [r.path, r.authorization])).toEqual([
      ["/auth/telebirr", null],
      ["/drops", null],
    ]);
  });

  it.each([
    ["429 RATE_LIMITED", () => problem(429, "RATE_LIMITED")],
    ["503 INTERNAL with Retry-After", () => busy()],
  ])(
    "a refresh answered %s keeps the session and the token (not used); the request gets its own 401",
    async (_, refused) => {
      const { api, session, storage, bridge, sent } = boot({
        answer: (path) => (path === "/auth/refresh" ? refused() : undefined),
      });
      await session.start();
      expireSessions();

      const result = await api.GET("/me");
      expect([result.response.status, toProblem(result.error, result.response).code]).toEqual([
        401,
        "UNAUTHENTICATED",
      ]);
      expect(sent.map((r) => r.path)).toEqual(["/auth/telebirr", "/me", "/auth/refresh"]);
      expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
      expect(stored(storage)).toMatchObject({ accessToken: "mock-access-1" });
      expect(session.getSnapshot().status).toBe("signed-in");

      await api.GET("/me"); // the next 401 may send that same token again
      const refreshes = sent.filter((r) => r.path === "/auth/refresh").map((r) => r.body);
      expect(refreshes).toHaveLength(2);
      expect(refreshes[1]).toBe(refreshes[0]);
      expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
    },
  );

  it.each<[string, () => Response]>([
    ["a bare 500", () => new Response("Bad gateway", { status: 500 })],
    ["500 INTERNAL", () => problem(500, "INTERNAL")],
    ["503 INTERNAL without Retry-After", () => problem(503, "INTERNAL")],
    ["a gateway's 429 (no problem body)", () => new Response("Slow down", { status: 429 })],
    ["422 VALIDATION", () => problem(422, "VALIDATION")],
    // Only the contract's two answers leave a token unused: status, code and media type (SEC6).
    ["500 RATE_LIMITED", () => problem(500, "RATE_LIMITED")],
    ["503 RATE_LIMITED", () => problem(503, "RATE_LIMITED")],
    ["429 INTERNAL with Retry-After", () => problem(429, "INTERNAL")],
    [
      "429 RATE_LIMITED as application/json",
      () => raw(429, coded(429, "RATE_LIMITED"), "application/json", { "Retry-After": "2" }),
    ],
    [
      "503 INTERNAL with Retry-After as text",
      () => raw(503, coded(503, "INTERNAL"), "text/plain", { "Retry-After": "2" }),
    ],
    ...NOT_A_SESSION.map(([name, answer]): [string, () => Response] => [`2xx ${name}`, answer]),
  ])(
    "a refresh answered %s: the request gets its own 401 and the token is spent; the next 401 signs in (F05d)",
    async (name, failed) => {
      const { api, session, storage, bridge, sent } = boot({
        answer: (path) => (path === "/auth/refresh" ? failed() : undefined),
      });
      await session.start();
      expireSessions();

      const result = await api.GET("/me");
      expect([result.response.status, toProblem(result.error, result.response).code]).toEqual([
        401,
        "UNAUTHENTICATED",
      ]);
      // One send of the request, one of the token (two after a lost answer: its one retry, 0.13.37): nothing more (S4).
      const lost = ["a bare 500", "500 INTERNAL", "503 INTERNAL with Retry-After as text"].includes(
        name,
      );
      expect(sent.map((r) => r.path)).toEqual([
        "/auth/telebirr",
        "/me",
        "/auth/refresh",
        ...(lost ? ["/auth/refresh"] : []),
      ]);
      expect(session.getSnapshot()).toEqual({
        status: "signed-in",
        consentRequired: false,
        identity: 0,
      });
      await expect(session.getToken()).resolves.toBe("mock-access-1");
      expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
      expect(stored(storage)).toBeNull();
      session.requireConsent();
      session.markConsented();
      expect(stored(storage)).toBeNull(); // still spent: nothing writes it back

      const next = await api.GET("/me"); // it was the previous identity's (F02d D9)
      expect([next.response.status, toProblem(next.error, next.response).code]).toEqual([
        401,
        "UNAUTHENTICATED",
      ]);
      expect(sent.map((r) => r.path)).toEqual([
        "/auth/telebirr",
        "/me",
        "/auth/refresh",
        ...(lost ? ["/auth/refresh"] : []),
        "/me",
        "/auth/telebirr",
      ]);
      expect((bridge as MockTelebirr).calls.getAuthCode).toBe(2);
      expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    },
  );

  it("a request started while a refresh runs waits for it and goes out once, with the new token", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let holdRefresh = true;
    const { api, session, sent } = boot({
      delay: (path) => (holdRefresh && path === "/auth/refresh" ? held : undefined),
    });
    await session.start();
    expireSessions();

    const first = api.GET("/me");
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    const second = api.GET("/wallet"); // starts mid-refresh
    holdRefresh = false;
    release();
    expect((await first).response.status).toBe(200);
    expect((await second).response.status).toBe(200);
    expect(sent.filter((r) => r.path === "/wallet")).toEqual([
      expect.objectContaining({ authorization: "Bearer mock-access-2" }),
    ]);
    expect(count("POST /auth/refresh")).toBe(1);
  });
});

describe("identity (F02d): whose session requests and sockets speak for", () => {
  /** Every snapshot the session publishes from now on, as `status identity`. */
  const published = (session: Session) => {
    const seen: string[] = [];
    session.subscribe(() => {
      const { status, identity } = session.getSnapshot();
      seen.push(`${status} ${identity}`);
    });
    return seen;
  };
  const refuseNextRefresh = () => refuse(mock);

  it("the first sign-in, a reload, refreshes and consent changes keep it", async () => {
    const first = boot();
    const seen = published(first.session);
    await first.session.start();
    expireSessions();
    await unwrap(first.api.GET("/me")); // a 401, one refresh, the request again
    first.session.requireConsent();
    first.session.markConsented();
    expect(count("POST /auth/refresh")).toBe(1);
    expect(seen).toEqual([
      "signing-in 0",
      "signed-in 0", // the first sign-in; the refresh changed nothing on the snapshot, so nothing is published (F02e)
      "signed-in 0", // consent required
      "signed-in 0", // consented
    ]);

    const reloaded = boot({ storage: first.storage });
    await reloaded.session.start();
    expect(reloaded.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
  });

  it("a refused refresh changes it once, already in the signing-in snapshot", async () => {
    const { api, session } = boot();
    await session.start();
    const seen = published(session);
    refuseNextRefresh();
    await api.GET("/me");
    expect(ops().slice(1)).toEqual([
      "GET /me 401",
      "POST /auth/refresh 401",
      "POST /auth/telebirr 200",
    ]);
    // The previous user's socket and data go while signing in, before the new sign-in answers.
    expect(seen).toEqual(["signing-in 1", "signed-in 1"]);
  });

  it("a fall to anonymous from signed-in changes it once", async () => {
    const bridge = createMockTelebirr();
    const { api, session } = boot({ bridge });
    await session.start();
    const seen = published(session);
    refuseNextRefresh();
    bridge.isInTelebirr = () => false;
    expect((await api.GET("/me")).response.status).toBe(401);
    expect(seen).toEqual(["signing-in 1", "anonymous 1"]);
  });

  it.each([
    ["anonymous", (bridge: MockTelebirr) => (bridge.isInTelebirr = () => false)],
    ["an error", (bridge: MockTelebirr) => (bridge.authOutcome = "failed")],
  ])("a sign-in after %s changes it once", async (_, unavailable) => {
    const bridge = createMockTelebirr();
    const undo = { isInTelebirr: bridge.isInTelebirr, authOutcome: bridge.authOutcome };
    unavailable(bridge);
    const { session } = boot({ bridge });
    await session.start();
    expect(session.getSnapshot().identity).toBe(0); // the first identity: nobody's
    const seen = published(session);
    Object.assign(bridge, undo);
    await session.retry();
    expect(seen).toEqual(["signing-in 1", "signed-in 1"]);
  });

  it("a token refresh publishes nothing when the snapshot is the same (F02e)", async () => {
    const { api, session } = boot();
    await session.start();
    const seen = published(session);
    expireSessions();
    await unwrap(api.GET("/me"));
    expect(count("POST /auth/refresh")).toBe(1);
    expect(seen).toEqual([]);
  });

  it("two overlapping retries are one sign-in and one new identity (F02e)", async () => {
    const bridge = createMockTelebirr({ authOutcome: "failed" });
    const { session } = boot({ bridge });
    await session.start();
    expect(session.getSnapshot().status).toBe("error");
    bridge.authOutcome = null;
    const seen = published(session);
    const first = session.retry();
    const second = session.retry(); // a second tap: the first sign-in is already running (signing-in)
    await Promise.all([first, second]);
    expect(count("POST /auth/telebirr")).toBe(1);
    expect(seen).toEqual(["signing-in 1", "signed-in 1"]);
  });

  it("a join sent with the previous identity's token is never sent for the next sign-in: no registration, its 401 comes back", async () => {
    const { api, session } = boot();
    await session.start();
    const dropId = FIXTURE_IDS.lgTv;
    const key = newIdempotencyKey();
    const join = () =>
      api.POST("/drops/{dropId}/registrations", {
        params: { path: { dropId }, header: idempotencyHeader(key) },
      });
    refuseNextRefresh();
    expect((await join()).response.status).toBe(401);
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    const joins = () =>
      mock.log.filter((entry) => entry.op === "POST /drops/{dropId}/registrations");
    expect(joins().map((entry) => entry.status)).toEqual([401]);
    expect(mock.db.myDrops[dropId]).toBeUndefined();
    // A tap by whoever is signed in now goes through.
    expect((await join()).response.status).toBe(201);
    expect(joins().map((entry) => entry.status)).toEqual([401, 201]);
  });

  it("a join tapped while a refused refresh runs is never sent with the next sign-in's token (F02e)", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const { api, session } = boot({
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
    });
    await session.start();
    refuseNextRefresh();
    const me = api.GET("/me"); // a 401: the refresh starts, held on the way
    await vi.waitFor(() => expect(count("GET /me")).toBe(1));
    const dropId = FIXTURE_IDS.lgTv;
    // The tap, while the refresh runs: its request waits for the token.
    const join = api.POST("/drops/{dropId}/registrations", {
      params: { path: { dropId }, header: idempotencyHeader(newIdempotencyKey()) },
    });
    release();
    await me;
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    expect((await join).response.status).toBe(401);
    expect(
      mock.log.filter((e) => e.op === "POST /drops/{dropId}/registrations").map((e) => e.status),
    ).toEqual([401]);
    expect(mock.db.myDrops[dropId]).toBeUndefined();
  });

  it("a 401 for a token from before a hand-over comes back as it is: no refresh, nothing sent again", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const { api, session } = boot({ delay: (path) => (path === "/wallet" ? held : undefined) });
    await session.start();
    const wallet = api.GET("/wallet"); // sent with the first identity's token, held on the way
    refuseNextRefresh();
    await api.GET("/me"); // the hand-over: a refused refresh, a new sign-in
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    release();
    expect((await wallet).response.status).toBe(401);
    expect(count("POST /auth/refresh")).toBe(1);
    expect(mock.log.filter((e) => e.op === "GET /wallet").map((e) => e.status)).toEqual([401]);
  });
});

describe("a refresh token that may have been used (F05d; 0.13.37: its one retry, never a third send)", () => {
  /** The server rotated the first session's refresh token, and its answer never arrived. */
  const loseRefreshAnswer = () => {
    expireSessions();
    mock.db.auth.usedRefreshTokens.push("mock-refresh-1");
    loseRefreshTwice(); // the answer and its one retry (0.13.37) both lost
  };

  it("a refresh whose answer and its one retry were lost is never sent again: the next 401 signs in with a new code", async () => {
    const { api, session, storage, bridge } = boot();
    await session.start();
    loseRefreshAnswer();
    await expect(unwrap(api.GET("/me"))).rejects.toMatchObject({ problem: { code: "NETWORK" } });

    expect((await api.GET("/me")).response.status).toBe(401);
    expect(count("POST /auth/refresh")).toBe(2); // the send and its one retry (0.13.37), never a third
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(2);
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    expect(stored(storage)).toMatchObject({ accessToken: "mock-access-2" });
    await expect(unwrap(api.GET("/me"))).resolves.toMatchObject({ handle: "Selam_42" });
  });

  it.each(["during", "after a lost"])(
    "a reload %s refresh signs in and never sends that token again",
    async (when) => {
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      const first = boot({
        delay: (path) => (when === "during" && path === "/auth/refresh" ? held : undefined),
      });
      await first.session.start();
      expireSessions();
      if (when !== "during") loseRefreshAnswer();
      const request = first.api.GET("/me").catch(() => undefined);
      if (when === "during") {
        await vi.waitFor(() => expect(first.sent.map((r) => r.path)).toContain("/auth/refresh"));
      } else {
        await request;
      }

      const reloaded = boot({ storage: first.storage });
      await reloaded.session.start();
      expect(reloaded.sent.map((r) => r.path)).toEqual(["/auth/telebirr"]);
      release();
      await request;
    },
  );

  it("a consent change never writes a spent token back; one that wasn't used is stored with it", async () => {
    const lost = boot();
    await lost.session.start();
    loseRefreshAnswer();
    await lost.api.GET("/me").catch(() => undefined);
    lost.session.requireConsent();
    expect(stored(lost.storage)).toBeNull();
    lost.session.markConsented();
    expect(stored(lost.storage)).toBeNull();

    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const limited = boot({
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
      answer: (path) => (path === "/auth/refresh" ? problem(429, "RATE_LIMITED") : undefined),
    });
    await limited.session.start();
    expireSessions();
    const request = limited.api.GET("/me");
    await vi.waitFor(() => expect(limited.sent.map((r) => r.path)).toContain("/auth/refresh"));
    limited.session.requireConsent();
    release();
    await request;
    expect(stored(limited.storage)).toMatchObject({ consentRequired: true });
  });

  it.each(NOT_A_SESSION)(
    "a refresh answered 2xx %s: a reload signs in and never sends that token again (C1)",
    async (_, answer) => {
      const first = boot({ answer: (path) => (path === "/auth/refresh" ? answer() : undefined) });
      await first.session.start();
      expireSessions();
      await first.api.GET("/me").catch(() => undefined);
      first.session.requireConsent(); // a write after the bad answer
      first.session.markConsented();

      const reloaded = boot({ storage: first.storage });
      await reloaded.session.start();
      expect(reloaded.sent.map((r) => r.path)).toEqual(["/auth/telebirr"]);
      expect(reloaded.session.getSnapshot().status).toBe("signed-in");
    },
  );

  it.each([
    ["telebirr fails", (bridge: MockTelebirr) => (bridge.authOutcome = "failed")],
    ["the exchange refuses", () => mock.use("auth:UNAUTHENTICATED", { once: true })],
  ])(
    "a spent token's sign-in that fails (%s): the sign-in error, no token, nothing stored",
    async (_, failing) => {
      const bridge = createMockTelebirr();
      const { api, session, storage } = boot({ bridge });
      await session.start();
      loseRefreshAnswer();
      await api.GET("/me").catch(() => undefined);
      failing(bridge);

      expect((await api.GET("/me")).response.status).toBe(401);
      expect(session.getSnapshot()).toEqual({
        status: "error",
        consentRequired: false,
        error: "failed",
        identity: 1,
      });
      await expect(session.getToken()).resolves.toBeNull();
      expect(stored(storage)).toBeNull();
    },
  );

  it("pending() never rejects, also when the refresh does, and is null with nothing in flight", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const { api, session, sent } = boot({
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
    });
    await session.start();
    expect(session.pending()).toBeNull();
    loseRefreshAnswer();
    const request = api.GET("/me").catch((error: unknown) => toProblem(error).code);
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    const work = session.pending();
    expect(work).not.toBeNull();
    release();
    await expect(work).resolves.toBeUndefined();
    expect(await request).toBe("NETWORK");
    expect(session.pending()).toBeNull();
  });

  it("a join whose refresh got no answer is never sent for the next sign-in", async () => {
    const { api, session } = boot();
    await session.start();
    loseRefreshAnswer();
    const dropId = FIXTURE_IDS.lgTv;
    const key = newIdempotencyKey();
    const join = () =>
      api.POST("/drops/{dropId}/registrations", {
        params: { path: { dropId }, header: idempotencyHeader(key) },
      });
    await expect(join()).rejects.toMatchObject({ problem: { code: "NETWORK" } });
    expect((await join()).response.status).toBe(401); // the resend of a lost answer, same key

    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    const joins = mock.log.filter((e) => e.op === "POST /drops/{dropId}/registrations");
    expect(joins.map((e) => e.status)).toEqual([401, 401]);
    expect(mock.db.myDrops[dropId]).toBeUndefined();
  });

  it("a request made as the spent token's sign-in begins waits for it", async () => {
    const { api, session, sent } = boot();
    await session.start();
    loseRefreshAnswer();
    await api.GET("/me").catch(() => undefined);
    let wallet: Promise<unknown> | undefined;
    session.subscribe(() => {
      if (session.getSnapshot().status === "signing-in") wallet = api.GET("/wallet");
    });
    await api.GET("/me");
    await wallet;
    expect(sent.filter((r) => r.path === "/wallet").map((r) => r.authorization)).toEqual([
      "Bearer mock-access-2",
    ]);
  });
});

describe("automatic sign-ins are limited (F05e G2): 3 in any 15 minutes", () => {
  const MIN = 60_000;
  /** The access token expires; a request's refresh fails; the next request's 401 finds the token spent. */
  async function failingRound(api: ReturnType<typeof boot>["api"]) {
    expireSessions();
    await api.GET("/me").catch(() => undefined);
    await api.GET("/me").catch(() => undefined);
  }

  it.each([
    ["gets no answer", () => void mock.use("refresh:NETWORK")],
    ["is refused", () => void mock.use("refresh:UNAUTHENTICATED")],
    ["answers without a session", () => undefined],
  ])(
    "ten refreshes in a row, each %s: three sign-ins, then the sign-in error",
    async (how, arrange) => {
      const { api, session, storage, bridge } = boot({
        answer: (path) =>
          how === "answers without a session" && path === "/auth/refresh"
            ? new Response(null, { status: 204 })
            : undefined,
      });
      await session.start();
      arrange();
      for (let round = 0; round < 10; round += 1) await failingRound(api);

      expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1 + 3); // the page's own, then three
      expect(session.getSnapshot()).toEqual({
        status: "error",
        consentRequired: false,
        error: "failed",
        identity: 4,
      });
      await expect(session.getToken()).resolves.toBeNull();
      expect(stored(storage)).toBeNull();
    },
  );

  it.each([
    ["1 ms before the first is 15 minutes old: none", 15 * MIN - 1, 4, "error"],
    ["when the first is 15 minutes old: one more", 15 * MIN, 5, "signed-in"],
  ])("the window slides (%s)", async (_, atMs, codes, status) => {
    const clock = monotonicClock();
    const { api, session, bridge } = boot();
    await session.start();
    let now = 0;
    const until = (ms: number) => {
      clock.advance(ms - now);
      now = ms;
    };
    mock.use("refresh:NETWORK");
    for (const at of [0, 5 * MIN, 10 * MIN]) {
      until(at);
      await failingRound(api);
    }
    until(atMs);
    await failingRound(api);
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(codes);
    expect(session.getSnapshot().status).toBe(status);

    if (status !== "signed-in") return;
    await failingRound(api); // only the first had left the window
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(codes);
    expect(session.getSnapshot().status).toBe("error");
  });

  it("a refresh that works doesn't clear the count", async () => {
    const { api, session, bridge } = boot();
    await session.start();
    for (let round = 0; round < 4; round += 1) {
      expireSessions();
      await unwrap(api.GET("/me")); // refreshed
      loseRefreshTwice(); // the answer and its one retry (0.13.37) both lost
      await failingRound(api);
    }
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1 + 3);
    expect(session.getSnapshot().status).toBe("error");
  });

  it("Try again is the user's: it always asks telebirr, and it doesn't clear the count", async () => {
    const { api, session, bridge } = boot();
    await session.start();
    mock.use("refresh:NETWORK");
    for (let round = 0; round < 4; round += 1) await failingRound(api);
    expect(session.getSnapshot().status).toBe("error");

    await session.retry();
    expect(session.getSnapshot().status).toBe("signed-in");
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1 + 3 + 1);
    await failingRound(api);
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1 + 3 + 1);
    expect(session.getSnapshot().status).toBe("error");
  });

  it("the page's first sign-in and Try again don't count", async () => {
    const bridge = createMockTelebirr({ authOutcome: "failed" });
    const { api, session } = boot({ bridge });
    await session.start();
    await session.retry();
    await session.retry();
    bridge.authOutcome = null;
    await session.retry();
    const before = bridge.calls.getAuthCode;
    mock.use("refresh:NETWORK");
    for (let round = 0; round < 3; round += 1) await failingRound(api);
    expect(bridge.calls.getAuthCode).toBe(before + 3);
    expect(session.getSnapshot().status).toBe("signed-in");
  });
});

describe("a spent token stays out of storage (F05e review)", () => {
  it("a refresh that returns the token just sent leaves it spent (CK3, SEC-E2)", async () => {
    const { api, session, storage, sent } = boot({
      answer: (path) =>
        path === "/auth/refresh"
          ? Response.json({ ...session200, refreshToken: "mock-refresh-1" })
          : undefined,
    });
    await session.start();
    expireSessions();
    expect((await api.GET("/me")).response.status).toBe(401);
    expect(stored(storage)).toBeNull();
    await api.GET("/me");
    expect(sent.filter((r) => r.path === "/auth/refresh")).toHaveLength(1);
  });

  it.each([
    [
      "throws",
      () => {
        throw new DOMException("refused", "SecurityError");
      },
    ],
    ["is ignored", () => undefined],
  ])("when removeItem %s, a reload still doesn't send it again (SEC-E1)", async (_, removeItem) => {
    const storage = { ...memoryStorage(), removeItem } as Storage;
    const first = boot({ storage });
    await first.session.start();
    expireSessions();
    loseRefreshTwice(); // the answer and its one retry (0.13.37) both lost
    await first.api.GET("/me").catch(() => undefined);

    const reloaded = boot({ storage });
    await reloaded.api.GET("/me").catch(() => undefined);
    expect(reloaded.sent.map((r) => r.path)).toEqual(["/auth/telebirr", "/me"]);
  });

  it("storage whose getter throws still signs in, in memory (SEC-E4)", async () => {
    const { session } = createAppApi({
      baseUrl: MOCK_BASE_URL,
      loadBridge: async () => createMockTelebirr(),
      storage: () => {
        throw new DOMException("blocked", "SecurityError");
      },
      insideTelebirr: true,
    });
    await session.start();
    expect(session.getSnapshot().status).toBe("signed-in");
  });
});

describe("onWork (F05f)", () => {
  it("a listener that throws can't break the one refresh or move the identity (Q1)", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let releaseWallet = () => {};
    const walletHeld = new Promise<void>((resolve) => (releaseWallet = resolve));
    const { api, session, bridge, sent } = boot({
      delay: (path) =>
        path === "/auth/refresh" ? held : path === "/wallet" ? walletHeld : undefined,
    });
    await session.start();
    expireSessions();
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const stop = session.onWork(() => {
      throw new TypeError("a listener's bug");
    });
    const wallet = api.GET("/wallet").catch(() => undefined); // sent before the refresh, answered during it
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/wallet"));
    const me = api.GET("/me").catch(() => undefined);
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    releaseWallet();
    await new Promise((resolve) => setTimeout(resolve, 20)); // its 401 arrives while the refresh runs
    release();
    await Promise.all([me, wallet]);
    expect(count("POST /auth/refresh")).toBe(1);
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
    expect(logged).toHaveBeenCalledWith("[session] a work listener failed (TypeError)");
    stop();
  });

  it("a listener that throws doesn't stop the others hearing the change (F05e Q6)", async () => {
    const { session } = boot();
    await session.start();
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const heard = vi.fn();
    const stops = [
      session.subscribe(() => {
        throw new TypeError("a listener's bug");
      }),
      session.subscribe(heard),
    ];
    expect(() => session.requireConsent()).not.toThrow();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(session.getSnapshot().consentRequired).toBe(true);
    expect(logged).toHaveBeenCalledWith("[session] a listener failed (TypeError)");
    stops.forEach((stop) => stop());
  });

  it("the unsubscribe ends it (Q2)", async () => {
    const { api, session } = boot();
    await session.start();
    const began = vi.fn();
    const stop = session.onWork(began);
    expireSessions();
    await api.GET("/me");
    expect(began).toHaveBeenCalledTimes(1);
    stop();
    expireSessions();
    await api.GET("/me");
    expect(began).toHaveBeenCalledTimes(1);
  });
});

describe("phase 1: no telebirr sign-in (F33a)", () => {
  /** A session the phone login hands over (verify's SIGNED_IN, signup's 201): the mock takes any other bearer. */
  const phoneSession = {
    accessToken: "phone-access",
    refreshToken: "phone-refresh",
    consentRequired: false,
  };
  const logouts = () => mock.log.filter((entry) => entry.op === "POST /auth/logout");
  /** Phase 1 as a live build runs it, signed in: a session the mock issued, stored, then the app reloaded. */
  async function phase1(options: Parameters<typeof boot>[0] = {}) {
    const storage = options.storage ?? memoryStorage();
    await boot({ storage }).session.start();
    const app = boot({ ...options, storage, insideTelebirr: false });
    await app.session.start();
    return app;
  }

  it("start() restores the stored session, else is anonymous: no telebirr, no request", async () => {
    const bridge = createMockTelebirr();
    const fresh = boot({ bridge, insideTelebirr: false });
    await fresh.session.start();
    expect(fresh.session.getSnapshot()).toEqual({
      status: "anonymous",
      consentRequired: false,
      identity: 0,
    });
    expect(bridge.calls.getAuthCode).toBe(0);
    expect(fresh.sent).toEqual([]);

    fresh.session.signIn(phoneSession);
    const reloaded = boot({ bridge, storage: fresh.storage, insideTelebirr: false });
    await reloaded.session.start();
    expect(reloaded.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
    expect(await reloaded.session.getToken()).toBe("phone-access");
    expect(bridge.calls.getAuthCode).toBe(0);
  });

  it("a refused refresh signs out as a new identity: the request's 401 comes back, nothing asks telebirr (D2)", async () => {
    const bridge = createMockTelebirr();
    const { api, session, storage, sent } = await phase1({ bridge });
    const seen: string[] = [];
    session.subscribe(() =>
      seen.push(`${session.getSnapshot().status} ${session.getSnapshot().identity}`),
    );
    expireSessions();
    mock.use("refresh:UNAUTHENTICATED", { once: true });
    expect((await api.GET("/me")).response.status).toBe(401);
    expect(seen).toEqual(["anonymous 1"]); // once, straight to signed out
    expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(sent.map((r) => r.path)).toEqual(["/me", "/auth/refresh"]);
    // Signed out: the next request goes without a token (the mock doesn't enforce auth), and nothing signs in.
    await api.GET("/me");
    expect(sent.at(-1)).toMatchObject({ path: "/me", authorization: null });
    expect(bridge.calls.getAuthCode).toBe(0);
  });

  it("a refresh whose answer was lost: a blip keeps the screen, and the next 401 signs out (D2)", async () => {
    const bridge = createMockTelebirr();
    const { api, session, storage } = await phase1({ bridge });
    expireSessions();
    mock.db.auth.usedRefreshTokens.push("mock-refresh-1");
    loseRefreshTwice(); // the answer and its one retry (0.13.37) both lost
    await expect(unwrap(api.GET("/me"))).rejects.toMatchObject({ problem: { code: "NETWORK" } });
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
    expect((await api.GET("/me")).response.status).toBe(401);
    expect(count("POST /auth/refresh")).toBe(2); // the send and its one retry, never a third
    expect(session.getSnapshot()).toEqual({
      status: "anonymous",
      consentRequired: false,
      identity: 1,
    });
    expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(bridge.calls.getAuthCode).toBe(0);
  });

  it("a join whose refresh is refused after the phone sign-in: its 401 comes back, and the new user stays signed in", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const { api, session, sent } = await phase1({
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
    });
    const dropId = FIXTURE_IDS.lgTv;
    expireSessions();
    mock.use("refresh:UNAUTHENTICATED", { once: true });
    const join = api.POST("/drops/{dropId}/registrations", {
      params: { path: { dropId }, header: idempotencyHeader(newIdempotencyKey()) },
    });
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    session.signIn(phoneSession); // someone signs in with their phone meanwhile
    release();
    expect((await join).response.status).toBe(401);
    expect(
      mock.log.filter((e) => e.op === "POST /drops/{dropId}/registrations").map((e) => e.status),
    ).toEqual([401]);
    expect(mock.db.myDrops[dropId]).toBeUndefined();
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    expect(await session.getToken()).toBe("phone-access");
  });

  it("signIn() stores the session as a new identity; something that isn't a session changes nothing", async () => {
    const { api, session, storage, sent } = boot({ insideTelebirr: false });
    await session.start();
    expect(() => session.signIn({ ...phoneSession, refreshToken: "" })).toThrow();
    expect(session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 0 });
    expect(stored(storage)).toBeNull();

    session.signIn({ ...phoneSession, expiresIn: 900 });
    expect(session.getSnapshot()).toEqual({
      status: "signed-in",
      consentRequired: false,
      identity: 1,
    });
    expect(stored(storage)).toEqual(phoneSession); // nothing else of the answer
    await api.GET("/me");
    expect(sent.at(-1)).toMatchObject({ path: "/me", authorization: "Bearer phone-access" });
  });

  it("signOut() forgets the session at once, as a new identity, then revokes its refresh token", async () => {
    const { api, session, storage, sent } = boot();
    await session.start();
    const out = session.signOut();
    // Before the logout answers: nothing of the session is left in this tab.
    expect(session.getSnapshot()).toEqual({
      status: "anonymous",
      consentRequired: false,
      identity: 1,
    });
    expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(await session.getToken()).toBeNull();
    await out;
    expect(logouts().map((entry) => entry.status)).toEqual([204]);
    const logout = sent.find((r) => r.path === "/auth/logout")!;
    expect(logout.authorization).toBeNull();
    expect(JSON.parse(logout.body)).toEqual({ refreshToken: "mock-refresh-1" });
    await api.GET("/me");
    expect(sent.at(-1)).toMatchObject({ path: "/me", authorization: null });
  });

  it.each([
    [
      "refused",
      {
        answer: (path: string) => (path === "/auth/logout" ? problem(500, "INTERNAL") : undefined),
      },
    ],
    [
      "offline",
      {
        delay: (path: string) =>
          path === "/auth/logout" ? Promise.reject(new TypeError("Failed to fetch")) : undefined,
      },
    ],
  ])("a logout %s still signs out", async (_, options) => {
    const { session, storage } = boot(options);
    await session.start();
    await expect(session.signOut()).resolves.toBeUndefined();
    expect(session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 1 });
    expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
  });

  it("a logout that never answers ends at its bound, signed out", async () => {
    const { session } = boot({
      delay: (path) => (path === "/auth/logout" ? new Promise(() => {}) : undefined),
    });
    await session.start();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      let ended = false;
      const out = session.signOut().then(() => (ended = true));
      await vi.advanceTimersByTimeAsync(SESSION_TIMING.authRequestMs - 1);
      expect(ended).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      await out;
      expect(session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 1 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("signed out already: nothing sent, no new identity", async () => {
    const anonymous = boot({ insideTelebirr: false });
    await anonymous.session.start();
    await anonymous.session.signOut();
    expect(anonymous.session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 0 });
    expect(logouts()).toEqual([]);
  });

  it("a refresh token a lost refresh may have used is still logged out: a rotated token ends its whole family (contract)", async () => {
    const lost = boot();
    await lost.session.start();
    expireSessions();
    mock.db.auth.usedRefreshTokens.push("mock-refresh-1");
    loseRefreshTwice(); // the answer and its one retry (0.13.37) both lost
    await lost.api.GET("/me").catch(() => undefined); // the server rotated it; the answer never came
    await lost.session.signOut();
    expect(lost.session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 1 });
    expect(
      lost.sent.filter((r) => r.path === "/auth/logout").map((r) => JSON.parse(r.body)),
    ).toEqual([{ refreshToken: "mock-refresh-1" }]);
    expect(count("POST /auth/refresh")).toBe(2); // the send and its one retry, never a third
  });

  it("a logout while a refresh runs: its answer never signs back in, and its new token is revoked", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const { api, session, storage, sent } = boot({
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
    });
    await session.start();
    expireSessions();
    const me = api.GET("/me");
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    await session.signOut(); // with the token the refresh carries (its family ends)
    release();
    expect((await me).response.status).toBe(401);
    expect(session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 1 });
    expect(storage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(await session.getToken()).toBeNull();
    // Then the refresh's own new token as well, whatever the server did with the first logout.
    await vi.waitFor(() =>
      expect(sent.filter((r) => r.path === "/auth/logout").map((r) => JSON.parse(r.body))).toEqual([
        { refreshToken: "mock-refresh-1" },
        { refreshToken: "mock-refresh-2" },
      ]),
    );
  });

  it("a phone sign-in while a refresh runs keeps the new session", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const { api, session, storage, sent } = boot({
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
    });
    await session.start();
    expireSessions();
    const me = api.GET("/me");
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    session.signIn(phoneSession);
    release();
    expect((await me).response.status).toBe(401); // the previous identity's request
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    expect(stored(storage)).toEqual(phoneSession);
    expect(await session.getToken()).toBe("phone-access");
  });

  it("A1's telebirr button after a logout, while that session's refresh still runs: a sign-in of its own", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const bridge = createMockTelebirr();
    const { api, session, sent } = boot({
      bridge,
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
    });
    await session.start();
    expireSessions();
    const me = api.GET("/me");
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    await session.signOut();
    await session.signInWithTelebirr(); // not the logged-out session's refresh
    expect(bridge.calls.getAuthCode).toBe(2);
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in" });
    release();
    await me;
  });

  it("retry() while a refresh runs is that refresh: no telebirr code, no new identity", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const bridge = createMockTelebirr();
    const { api, session, sent } = boot({
      bridge,
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
    });
    await session.start();
    expireSessions();
    const me = api.GET("/me");
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    const retried = session.retry();
    release();
    await retried;
    await me;
    expect(bridge.calls.getAuthCode).toBe(1);
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
  });

  it("a request whose deadline passed during the refresh is never sent again, though its timer hasn't fired (F04f SEC1)", async () => {
    const clock = monotonicClock();
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const { api, session, sent } = boot({
      delay: (path) => (path === "/auth/refresh" ? held : undefined),
    });
    await session.start();
    expireSessions();
    // A hidden page: the deadline's 60 s timer is throttled, the monotonic clock isn't.
    const me = answerBy(deadlineIn(60_000), (signal) => api.GET("/me", { signal }));
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    clock.advance(60_001);
    release();
    await expect(me).rejects.toMatchObject({ problem: { code: "NETWORK" } });
    await vi.waitFor(() => expect(count("POST /auth/refresh")).toBe(1));
    expect(mock.log.filter((entry) => entry.op === "GET /me").map((entry) => entry.status)).toEqual(
      [401],
    );
  });

  it("the resend carries the request's own signal, even when clone() drops it (F04f SEC2)", async () => {
    let resent: Request | undefined;
    let mes = 0;
    const { session } = boot({
      answer: (path, request) => {
        if (path !== "/me" || ++mes < 2) return undefined;
        resent = request;
        return Response.json({});
      },
    });
    await session.start();
    expireSessions();
    const controller = new AbortController();
    const request = new Request(`${MOCK_BASE_URL}/me`, {
      headers: { Authorization: `Bearer ${await session.getToken()}` },
      signal: controller.signal,
    });
    request.clone = () => new Request(request.url, { headers: request.headers }); // a clone without the signal
    await session.fetch(request);
    expect(resent).toBeDefined();
    controller.abort();
    expect(resent!.signal.aborted).toBe(true);
  });
});

// F63 (the owner, 3 Dec 2026: "Stay signed in"): outside telebirr the refresh token is kept on the phone
// (`localStorage`, one key, with the login it belongs to); a launch with no session in its tab refreshes once, silently;
// every refresh, in any tab, runs one at a time and sends only the kept token, so none is ever sent twice.
describe("stay signed in between launches (F63)", () => {
  /** One lock for every "tab" of the test, as `navigator.locks` is one per browser. */
  function sharedLock() {
    let tail: Promise<unknown> = Promise.resolve();
    return <T>(run: () => Promise<T>): Promise<T> => {
      const next = tail.then(run, run);
      tail = next.catch(() => undefined);
      return next;
    };
  }
  /** A tab of one browser: its own sessionStorage, the browser's localStorage and lock. */
  const tab = (
    browser: { keep: Storage; lock: ReturnType<typeof sharedLock> },
    storage = memoryStorage(),
  ) => boot({ storage, keep: browser.keep, lock: browser.lock, insideTelebirr: false });
  const newBrowser = () => ({ keep: memoryStorage(), lock: sharedLock() });
  const kept = (keep: Storage) => JSON.parse(keep.getItem(KEPT_STORAGE_KEY) ?? "null");
  const refreshes = () => mock.log.filter((entry) => entry.op === "POST /auth/refresh");
  /** The refresh tokens the apps sent, in order (the mock's log redacts them). */
  const sentTokens = (...apps: ReturnType<typeof boot>[]) =>
    apps.flatMap((app) =>
      app.sent
        .filter((request) => request.path === "/auth/refresh")
        .map((request) => (JSON.parse(request.body) as { refreshToken: string }).refreshToken),
    );
  /** Signed in as the mock's first session (its tokens work): a sign-in, as the phone login's answer. */
  const signedIn = async (browser = newBrowser()) => {
    mock.db.counters.session = 1;
    const first = tab(browser);
    await first.session.start();
    first.session.signIn({
      accessToken: "mock-access-1",
      refreshToken: "mock-refresh-1",
      consentRequired: false,
    });
    return { browser, first };
  };

  it("a sign-in keeps only the refresh token and its login in localStorage; the tab's copy has no refresh token", async () => {
    const { browser, first } = await signedIn();
    expect(kept(browser.keep)).toEqual({
      refreshToken: "mock-refresh-1",
      login: expect.any(String),
    });
    expect(browser.keep.length).toBe(1);
    const copy = JSON.parse(first.storage.getItem(SESSION_STORAGE_KEY)!);
    expect(copy).toEqual({
      accessToken: "mock-access-1",
      consentRequired: false,
      login: kept(browser.keep).login,
    });
    expect(JSON.stringify(copy)).not.toContain("mock-refresh-1");
  });

  it("a launch with no session in its tab: one silent refresh with the kept token, signed in, the new token kept (rotation)", async () => {
    const { browser } = await signedIn();
    const login = kept(browser.keep).login;
    const launched = tab(browser); // a new page: an empty sessionStorage
    await launched.session.start();
    expect(launched.session.getSnapshot()).toMatchObject({ status: "signed-in" });
    expect(sentTokens(launched)).toEqual(["mock-refresh-1"]);
    expect(kept(browser.keep)).toEqual({ refreshToken: "mock-refresh-2", login });
    expect(await launched.session.getToken()).toBe("mock-access-2");
  });

  it("a launch whose kept token is refused (401: expired, revoked, the 90-day cap): the token removed, signed out, no error", async () => {
    const { browser } = await signedIn();
    mock.use("refresh:UNAUTHENTICATED", { once: true });
    const launched = tab(browser);
    await launched.session.start();
    expect(launched.session.getSnapshot()).toMatchObject({ status: "anonymous" });
    expect(browser.keep.getItem(KEPT_STORAGE_KEY)).toBeNull();
  });

  it("offline at launch: nothing sent, the token kept, the offline sign-in error; Try again refreshes", async () => {
    const { browser } = await signedIn();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const launched = tab(browser);
    await launched.session.start();
    expect(launched.session.getSnapshot()).toMatchObject({ status: "error", error: "offline" });
    expect(refreshes()).toHaveLength(0);
    expect(kept(browser.keep).refreshToken).toBe("mock-refresh-1");
    vi.restoreAllMocks();
    await launched.session.retry();
    expect(launched.session.getSnapshot()).toMatchObject({ status: "signed-in" });
    expect(refreshes()).toHaveLength(1);
  });

  it("rotation after a 401 replaces the kept token; the old one is never kept again", async () => {
    const { browser, first } = await signedIn();
    const login = kept(browser.keep).login;
    expireSessions();
    await unwrap(first.api.GET("/me"));
    expect(kept(browser.keep)).toEqual({ refreshToken: "mock-refresh-2", login });
    first.session.markConsented(); // a consent change rewrites this tab's copy, never the kept token
    expect(kept(browser.keep)).toEqual({ refreshToken: "mock-refresh-2", login });
  });

  it("two tabs refreshing at once: one at a time, each refresh token sent once, so drop-backend never sees a reuse", async () => {
    const { browser, first } = await signedIn();
    const second = tab(browser);
    await second.session.start(); // the launch refresh: mock-refresh-1 → mock-refresh-2
    expireSessions();
    await Promise.all([unwrap(first.api.GET("/me")), unwrap(second.api.GET("/me"))]);
    const sent = sentTokens(first, second);
    // The second tab's launch (1), then one per tab after the 401s, each with the token the one before rotated in.
    expect([...sent].sort()).toEqual(["mock-refresh-1", "mock-refresh-2", "mock-refresh-3"]);
    expect(new Set(sent).size).toBe(sent.length); // never the same token twice
    expect(refreshes().every((entry) => entry.status === 200)).toBe(true);
    expect(first.session.getSnapshot().status).toBe("signed-in");
    expect(second.session.getSnapshot().status).toBe("signed-in");
  });

  it("a reloaded tab never sends its own older copy: it refreshes with the token another tab rotated", async () => {
    const { browser, first } = await signedIn();
    const other = tab(browser);
    await other.session.start(); // rotated: mock-refresh-2 kept
    const reloaded = tab(browser, first.storage); // the first tab, reloaded: its copy restored
    await reloaded.session.start();
    expireSessions();
    await unwrap(other.api.GET("/me")); // the other tab rotates again after the reload: mock-refresh-3 kept
    expireSessions();
    await unwrap(reloaded.api.GET("/me")); // the reloaded tab must send that one, not the one it restored with
    expect(sentTokens(other, reloaded)).toEqual([
      "mock-refresh-1",
      "mock-refresh-2",
      "mock-refresh-3",
    ]);
    expect(reloaded.session.getSnapshot().status).toBe("signed-in");
  });

  it("another login on this phone (a sign-in in another tab): this tab signs out at its next refresh, never adopts it", async () => {
    const { browser, first } = await signedIn();
    const other = tab(browser);
    await other.session.start();
    mock.db.counters.session = 5;
    other.session.signIn({
      accessToken: "mock-access-5",
      refreshToken: "mock-refresh-5",
      consentRequired: false,
    });
    expireSessions();
    await first.api.GET("/me");
    expect(first.session.getSnapshot().status).toBe("anonymous");
    expect(kept(browser.keep).refreshToken).toBe("mock-refresh-5"); // the other login's token stays
    // This login's own token is let go of with POST /auth/logout, never left alive (review C4).
    await vi.waitFor(() =>
      expect(first.sent.filter((request) => request.path === "/auth/logout")).toHaveLength(1),
    );
    expect(JSON.parse(first.sent.find((request) => request.path === "/auth/logout")!.body)).toEqual(
      {
        refreshToken: "mock-refresh-1",
      },
    );
  });

  it("logout revokes and removes the kept token; a new page is signed out", async () => {
    const { browser, first } = await signedIn();
    await first.session.signOut();
    expect(browser.keep.getItem(KEPT_STORAGE_KEY)).toBeNull();
    expect(first.sent.filter((request) => request.path === "/auth/logout")).toHaveLength(1);
    const launched = tab(browser);
    await launched.session.start();
    expect(launched.session.getSnapshot()).toMatchObject({ status: "anonymous" });
    expect(refreshes()).toHaveLength(0);
  });

  it("nothing but the kept token and its login ever goes to localStorage: no access token, no phone, nothing from /me", async () => {
    const { browser, first } = await signedIn();
    const writes = vi.spyOn(browser.keep, "setItem");
    expireSessions();
    await unwrap(first.api.GET("/me"));
    await unwrap(first.api.GET("/wallet"));
    for (const [key, value] of writes.mock.calls) {
      expect(key).toBe(KEPT_STORAGE_KEY);
      expect(Object.keys(JSON.parse(value)).sort()).toEqual(["login", "refreshToken"]);
      expect(value).not.toMatch(/mock-access|\+251|phone/);
    }
    expect(writes).toHaveBeenCalled();
  });

  it.each([
    [
      "full (setItem throws)",
      () =>
        ({
          ...memoryStorage(),
          setItem: () => {
            throw new DOMException("full", "QuotaExceededError");
          },
        }) as Storage,
    ],
    [
      "turned off (null, as an Android WebView without DOM storage)",
      () => null as unknown as Storage,
    ],
  ])(
    "a localStorage that's %s: the session refreshes from this tab as before F63, never signed out at its first 401 (review Q1, C1)",
    async (_, broken) => {
      mock.db.counters.session = 1;
      const app = boot({
        storage: memoryStorage(),
        keep: broken(),
        lock: sharedLock(),
        insideTelebirr: false,
      });
      await app.session.start();
      app.session.signIn({
        accessToken: "mock-access-1",
        refreshToken: "mock-refresh-1",
        consentRequired: false,
      });
      expireSessions();
      await unwrap(app.api.GET("/me"));
      expect(app.session.getSnapshot().status).toBe("signed-in");
      expect(sentTokens(app)).toEqual(["mock-refresh-1"]);
    },
  );

  it("without a cross-tab lock nothing is kept: the session lives in this tab, as before F63 (review SEC2)", async () => {
    mock.db.counters.session = 1;
    const keep = memoryStorage();
    const app = boot({ storage: memoryStorage(), keep, insideTelebirr: false });
    await app.session.start();
    app.session.signIn({
      accessToken: "mock-access-1",
      refreshToken: "mock-refresh-1",
      consentRequired: false,
    });
    expect(keep.length).toBe(0);
    expect(JSON.parse(app.storage.getItem(SESSION_STORAGE_KEY)!).refreshToken).toBe(
      "mock-refresh-1",
    );
  });

  it("a telebirr sign-in in a build that keeps (a live build's phase 2): nothing kept, it refreshes with its own token and survives a reload (review SEC1)", async () => {
    const browser = newBrowser();
    const storage = memoryStorage();
    const app = boot({
      storage,
      keep: browser.keep,
      lock: browser.lock,
      insideTelebirr: false,
      bridge: createMockTelebirr(),
    });
    await app.session.start(); // outside the mock world's auto sign-in: the A1 button asks telebirr
    await app.session.signInWithTelebirr();
    expect(app.session.getSnapshot().status).toBe("signed-in");
    expect(browser.keep.length).toBe(0);
    const own = JSON.parse(storage.getItem(SESSION_STORAGE_KEY)!).refreshToken;
    expireSessions();
    await unwrap(app.api.GET("/me"));
    expect(sentTokens(app)).toEqual([own]);
    const reloaded = boot({
      storage,
      keep: browser.keep,
      lock: browser.lock,
      insideTelebirr: false,
    });
    await reloaded.session.start();
    expect(reloaded.session.getSnapshot().status).toBe("signed-in");
  });

  it("a launch answered 429 (the contract: not used): the token kept, the sign-in error, Try again refreshes (review C3)", async () => {
    const { browser } = await signedIn();
    mock.use("refresh:RATE_LIMITED", { once: true });
    const launched = tab(browser);
    await launched.session.start();
    expect(launched.session.getSnapshot()).toMatchObject({ status: "error" });
    expect(kept(browser.keep).refreshToken).toBe("mock-refresh-1");
    await launched.session.retry();
    expect(launched.session.getSnapshot()).toMatchObject({ status: "signed-in" });
  });

  it("a launch whose answer never came (the contract: it may have been used): signed out, the token gone (review C3)", async () => {
    const { browser } = await signedIn();
    loseRefreshTwice(); // the answer and its one retry (0.13.37) both lost
    const launched = tab(browser);
    await launched.session.start();
    expect(launched.session.getSnapshot()).toMatchObject({ status: "anonymous" });
    expect(browser.keep.getItem(KEPT_STORAGE_KEY)).toBeNull();
    expect(sentTokens(launched)).toEqual(["mock-refresh-1", "mock-refresh-1"]); // and its one retry (0.13.37)
  });

  it("a refresh after a 401 answered 429: the kept token restored for the next one (review C3)", async () => {
    const { browser, first } = await signedIn();
    const login = kept(browser.keep).login;
    expireSessions();
    mock.use("refresh:RATE_LIMITED", { once: true });
    await first.api.GET("/me");
    expect(kept(browser.keep)).toEqual({ refreshToken: "mock-refresh-1", login });
  });

  it("inside telebirr nothing is kept (the bridge signs in at each launch, F63 D6)", async () => {
    const browser = newBrowser();
    const app = boot({ keep: browser.keep, lock: browser.lock });
    await app.session.start();
    expect(app.session.getSnapshot().status).toBe("signed-in");
    expect(browser.keep.length).toBe(0);
  });
});

describe("the lost-answer refresh retry (0.13.37, B16g; F68)", () => {
  /** Phase 1, signed in as the mock's first session (its tokens work). */
  const signedIn = async (options: Parameters<typeof boot>[0] = {}) => {
    mock.db.counters.session = 1;
    const app = boot({ insideTelebirr: false, ...options });
    await app.session.start();
    app.session.signIn({
      accessToken: "mock-access-1",
      refreshToken: "mock-refresh-1",
      consentRequired: false,
    });
    return app;
  };
  const refreshBodies = (app: ReturnType<typeof boot>) =>
    app.sent
      .filter((request) => request.path === "/auth/refresh")
      .map((request) => (JSON.parse(request.body) as { refreshToken: string }).refreshToken);
  /** The API's problem+json 429 RATE_LIMITED, or 503 INTERNAL, with its own `Retry-After`. */
  const limited = (status: number, seconds: number) =>
    raw(
      status,
      coded(status, status === 429 ? "RATE_LIMITED" : "INTERNAL"),
      "application/problem+json",
      {
        "Retry-After": String(seconds),
      },
    );
  /** Lets the requests in flight answer (the mock answers on real turns of the event loop, not on fake timers). */
  const settle = async () => {
    for (let turn = 0; turn < 50; turn += 1) await new Promise((resolve) => setImmediate(resolve));
  };

  it("a lost answer, then the retry's 200: still signed in, with the retry's tokens", async () => {
    const app = await signedIn();
    expireSessions();
    mock.db.auth.loseRefreshAnswers = 1; // the server rotates (issuing -2), and its answer never arrives
    await expect(unwrap(app.api.GET("/me"))).resolves.toMatchObject({ handle: "Selam_42" });
    expect(refreshBodies(app)).toEqual(["mock-refresh-1", "mock-refresh-1"]); // at once, the same token
    expect(await app.session.getToken()).toBe("mock-access-3"); // the retry's pair, not the lost one
    expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    expect(stored(app.storage)).toMatchObject({ refreshToken: "mock-refresh-3" });
  });

  it("a lost answer, then a 401 on the retry: signed out (sign in again)", async () => {
    let refreshes = 0;
    const app = await signedIn({
      answer: (path) =>
        path === "/auth/refresh" && ++refreshes === 2 ? problem(401, "UNAUTHENTICATED") : undefined,
    });
    expireSessions();
    mock.db.auth.loseRefreshAnswers = 1;
    await app.api.GET("/me");
    expect(refreshBodies(app)).toEqual(["mock-refresh-1", "mock-refresh-1"]);
    expect(app.session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 2 });
  });

  it("a lost answer, then a 429 with Retry-After on the retry: the server's wait, never less, then a 200: signed in (review S1)", async () => {
    let refreshes = 0;
    const app = await signedIn({
      answer: (path) => {
        if (path !== "/auth/refresh") return undefined;
        refreshes += 1;
        if (refreshes === 1) throw new TypeError("Failed to fetch"); // no answer
        return refreshes === 2 ? limited(429, 3) : undefined; // Retry-After: 3, then the mock's 200
      },
    });
    expireSessions();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const me = unwrap(app.api.GET("/me"));
      await settle();
      expect(refreshes).toBe(2);
      await vi.advanceTimersByTimeAsync(2_999);
      expect(refreshes).toBe(2); // not before the server's time
      await vi.advanceTimersByTimeAsync(1);
      vi.useRealTimers();
      await expect(me).resolves.toMatchObject({ handle: "Selam_42" });
      expect(refreshes).toBe(3);
      expect(refreshBodies(app)).toEqual(["mock-refresh-1", "mock-refresh-1", "mock-refresh-1"]);
      expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ["the API's 429: the token stays (a used token is never limited)", 429, "mock-refresh-1"],
    ["a 503: it can't say, so a loss: spent", 503, null],
  ])(
    "a lost answer, then a Retry-After longer than the app waits (30 s) on the retry: never resent early; %s (review C2)",
    async (_, status, kept) => {
      let refreshes = 0;
      const app = await signedIn({
        answer: (path) => {
          if (path !== "/auth/refresh") return undefined;
          refreshes += 1;
          if (refreshes === 1) throw new TypeError("Failed to fetch");
          return limited(status, 30);
        },
      });
      expireSessions();
      const result = await app.api.GET("/me");
      expect(result.response.status).toBe(401); // the request's own answer
      expect(refreshes).toBe(2);
      expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
      expect(stored(app.storage)?.refreshToken ?? null).toBe(kept);
    },
  );

  it("a body that breaks off after the headers (a dropped connection) is a lost answer: the retry signs in (review C1)", async () => {
    let refreshes = 0;
    const app = await signedIn({
      answer: (path) => {
        if (path !== "/auth/refresh" || ++refreshes > 1) return undefined;
        const body = new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"accessToken":"mock-acc'));
            controller.error(new TypeError("connection reset"));
          },
        });
        return new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });
      },
    });
    expireSessions();
    await expect(unwrap(app.api.GET("/me"))).resolves.toMatchObject({ handle: "Selam_42" });
    expect(refreshBodies(app)).toEqual(["mock-refresh-1", "mock-refresh-1"]);
    expect(await app.session.getToken()).toBe("mock-access-2");
  });

  describe("back online (review Q1)", () => {
    const offline = (value: boolean) =>
      vi.spyOn(navigator, "onLine", "get").mockReturnValue(!value);
    afterEach(() => {
      vi.useRealTimers();
      vi.restoreAllMocks();
    });
    /** The first refresh gets no answer (the device dropped), the next ones reach the mock. */
    const dropFirst = () => {
      let refreshes = 0;
      return (path: string) => {
        if (path === "/auth/refresh" && ++refreshes === 1) throw new TypeError("Failed to fetch");
        return undefined;
      };
    };

    it("offline at the loss: the retry waits for the device, then goes at once; the listener removed", async () => {
      const app = await signedIn({ answer: dropFirst() });
      expireSessions();
      offline(true);
      const removed = vi.spyOn(window, "removeEventListener");
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const me = unwrap(app.api.GET("/me"));
      await settle();
      await vi.advanceTimersByTimeAsync(3_000);
      expect(refreshBodies(app)).toHaveLength(1); // still waiting for the device
      offline(false);
      window.dispatchEvent(new Event("online"));
      vi.useRealTimers();
      await expect(me).resolves.toMatchObject({ handle: "Selam_42" });
      expect(refreshBodies(app)).toEqual(["mock-refresh-1", "mock-refresh-1"]);
      expect(removed).toHaveBeenCalledWith("online", expect.any(Function));
    });

    it("offline through the whole wait: no retry; the request fails NETWORK, and the next 401 signs out", async () => {
      const app = await signedIn({ answer: dropFirst() });
      expireSessions();
      offline(true);
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      const me = unwrap(app.api.GET("/me")).catch((error: unknown) => error);
      await settle();
      await vi.advanceTimersByTimeAsync(SESSION_TIMING.refreshOnlineWaitMs);
      vi.useRealTimers();
      expect(await me).toMatchObject({ problem: { code: "NETWORK" } });
      expect(refreshBodies(app)).toHaveLength(1);
      offline(false);
      expect((await app.api.GET("/me")).response.status).toBe(401);
      expect(refreshBodies(app)).toHaveLength(1); // never sent again
      expect(app.session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 2 });
    });

    it("a logout while the retry waits for the device: no retry is sent (review SEC3)", async () => {
      const app = await signedIn({ answer: dropFirst() });
      expireSessions();
      offline(true);
      const me = app.api.GET("/me").catch(() => undefined);
      await settle();
      await app.session.signOut();
      offline(false);
      window.dispatchEvent(new Event("online"));
      await me;
      expect(refreshBodies(app)).toHaveLength(1);
      expect(app.session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 2 });
    });

    it("a logout while the retry is out: its new pair is never adopted, its refresh token revoked (review SEC3)", async () => {
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      let refreshes = 0;
      const app = await signedIn({
        answer: dropFirst(),
        delay: (path) => (path === "/auth/refresh" && ++refreshes === 2 ? held : undefined),
      });
      expireSessions();
      const me = app.api.GET("/me").catch(() => undefined);
      await vi.waitFor(() => expect(refreshBodies(app)).toHaveLength(2));
      await app.session.signOut();
      release();
      await me;
      await vi.waitFor(() =>
        expect(
          app.sent
            .filter((request) => request.path === "/auth/logout")
            .map((request) => (JSON.parse(request.body) as { refreshToken: string }).refreshToken),
        ).toContain("mock-refresh-2"),
      );
      expect(app.session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 2 });
    });
  });

  it("the retry is sent within 30 s of the first send (the request's timeout and the online wait), inside the server's 30 s window (review SEC4; F74, Q5)", () => {
    // The contract's REFRESH_RETRY_WINDOW_S (30 s) counts from the server's rotation, at most one timeout before.
    expect(SESSION_TIMING.refreshRequestMs + SESSION_TIMING.refreshOnlineWaitMs).toBeLessThan(
      30_000,
    );
  });

  // F72 (F12h review C2): a 429 or 503 on the retry is waited out and resent only while the send can still reach the
  // server inside its 30 s window, which counts from its rotation (after the first send): never one that would land past.
  it("a busy 503 on the retry is resent only while it can reach the server's 30 s window (F72, review C2)", async () => {
    let sent = 0;
    const never = new Promise<void>(() => {});
    const app = await signedIn({
      delay: (path) => (path === "/auth/refresh" && ++sent === 1 ? never : undefined),
      answer: (path) => (path === "/auth/refresh" ? limited(503, 9) : undefined),
    });
    expireSessions();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    try {
      const me = app.api.GET("/me");
      await settle();
      await vi.advanceTimersByTimeAsync(SESSION_TIMING.refreshRequestMs); // the first answer never comes: lost
      await settle();
      expect(sent).toBe(2); // the retry, at once (12 s after the first send)
      await vi.advanceTimersByTimeAsync(9_000);
      await settle();
      expect(sent).toBe(3); // busy: one wait, one resend (21 s)
      await vi.advanceTimersByTimeAsync(20_000);
      await settle();
      expect(sent).toBe(3); // the next would go at 30 s, past what can still land inside the window: none
      vi.useRealTimers();
      expect((await me).response.status).toBe(401); // lost: the request's own answer comes back
    } finally {
      vi.useRealTimers();
    }
  });

  // F74 (F12i review SEC-M3): the bound is checked again after the wait. A backgrounded WebView runs its timer late; the
  // resend would then land past the server's window, so it isn't sent and the first loss stands.
  it("a resend whose wait ran past the 28 s bound isn't sent (F74, review SEC-M3)", async () => {
    let sent = 0;
    const never = new Promise<void>(() => {});
    const app = await signedIn({
      delay: (path) => (path === "/auth/refresh" && ++sent === 1 ? never : undefined),
      answer: (path) => (path === "/auth/refresh" ? limited(503, 9) : undefined),
    });
    expireSessions();
    let clock = 1_000;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const me = app.api.GET("/me");
      await settle();
      clock += SESSION_TIMING.refreshRequestMs;
      await vi.advanceTimersByTimeAsync(SESSION_TIMING.refreshRequestMs); // the first answer never comes: lost
      await settle();
      expect(sent).toBe(2); // the retry; busy, 9 s to wait: inside the window when the wait began
      clock += 20_000; // the page was in the background: the clock ran on, the timer didn't
      await vi.advanceTimersByTimeAsync(9_000);
      await settle();
      expect(sent).toBe(2); // past 28 s since the first send by the time the wait ended: not sent
      vi.useRealTimers();
      expect((await me).response.status).toBe(401); // lost: the request's own answer comes back
    } finally {
      vi.useRealTimers();
    }
  });

  // F74 (F12i review SEC1): the first retry too — its timers (the request's abort, the online wait) run late in a
  // backgrounded WebView; a retry past the window would land after the server's 30 s, so the first loss stands.
  it("the first retry isn't sent once the first send is 28 s old (a late abort timer; F74, review SEC1)", async () => {
    let sent = 0;
    const never = new Promise<void>(() => {});
    const app = await signedIn({
      delay: (path) => (path === "/auth/refresh" && ++sent === 1 ? never : undefined),
    });
    expireSessions();
    let clock = 1_000;
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const me = app.api.GET("/me").catch((error: unknown) => error); // its loss caught as it comes
      await settle();
      clock += 40_000; // the page was in the background: the abort's timer fires 40 s on
      await vi.advanceTimersByTimeAsync(SESSION_TIMING.refreshRequestMs);
      await settle();
      expect(sent).toBe(1); // no retry past the window
      vi.useRealTimers();
      // The first loss stands: a network blip for the request (the token kept, never sent late).
      expect(await me).toMatchObject({ problem: { code: "NETWORK" } });
    } finally {
      vi.useRealTimers();
    }
  });

  // F74 (F12i review SEC2): a phone asleep during the wait may not move the monotonic clock: the wall clock bounds it too.
  it("a resend after the phone slept through its wait isn't sent: the wall clock bounds it too (F74, review SEC2)", async () => {
    let sent = 0;
    const never = new Promise<void>(() => {});
    const app = await signedIn({
      delay: (path) => (path === "/auth/refresh" && ++sent === 1 ? never : undefined),
      answer: (path) => (path === "/auth/refresh" ? limited(503, 9) : undefined),
    });
    expireSessions();
    let clock = 1_000;
    let wall = Date.now();
    vi.spyOn(performance, "now").mockImplementation(() => clock);
    vi.spyOn(Date, "now").mockImplementation(() => wall);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const me = app.api.GET("/me");
      await settle();
      clock += SESSION_TIMING.refreshRequestMs;
      wall += SESSION_TIMING.refreshRequestMs;
      await vi.advanceTimersByTimeAsync(SESSION_TIMING.refreshRequestMs); // lost
      await settle();
      expect(sent).toBe(2); // the retry; busy, 9 s to wait
      clock += 9_000; // asleep: the monotonic clock counts only the 9 s it was awake
      wall += 60_000; // the wall clock counts the minute
      await vi.advanceTimersByTimeAsync(9_000);
      await settle();
      expect(sent).toBe(2);
      vi.useRealTimers();
      expect((await me).response.status).toBe(401);
    } finally {
      vi.useRealTimers();
    }
  });

  it("two lost answers in a row: the token spent, never sent a third time; the next 401 signs out", async () => {
    const app = await signedIn();
    expireSessions();
    loseRefreshTwice();
    await expect(unwrap(app.api.GET("/me"))).rejects.toMatchObject({
      problem: { code: "NETWORK" },
    });
    expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 }); // a blip keeps the screen
    expect((await app.api.GET("/me")).response.status).toBe(401);
    expect(refreshBodies(app)).toEqual(["mock-refresh-1", "mock-refresh-1"]);
    expect(app.session.getSnapshot()).toMatchObject({ status: "anonymous", identity: 2 });
  });

  it("no answer within refreshRequestMs: the request aborted, the retry's pair kept, the late answer never read", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let refreshes = 0;
    const app = await signedIn({
      delay: (path) => (path === "/auth/refresh" && ++refreshes === 1 ? held : undefined),
    });
    expireSessions();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    try {
      const me = unwrap(app.api.GET("/me"));
      await vi.advanceTimersByTimeAsync(SESSION_TIMING.refreshRequestMs - 1);
      expect(refreshes).toBe(1); // still waiting for the first
      await vi.advanceTimersByTimeAsync(1);
      await vi.waitFor(() => expect(refreshes).toBe(2)); // the retry, at once
      vi.useRealTimers();
      await expect(me).resolves.toMatchObject({ handle: "Selam_42" });
      release(); // the abandoned request's answer, late: aborted, it never reaches the server
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(mock.log.filter((entry) => entry.op === "POST /auth/refresh")).toHaveLength(1);
      expect(await app.session.getToken()).toBe("mock-access-2");
      expect(app.session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 1 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a launch's lost answer, then the retry's 200: signed in, the retry's token kept", async () => {
    const browser = { keep: memoryStorage(), lock: <T>(run: () => Promise<T>) => run() };
    await signedIn({ keep: browser.keep, lock: browser.lock });
    const login = JSON.parse(browser.keep.getItem(KEPT_STORAGE_KEY)!).login as string;
    mock.db.auth.loseRefreshAnswers = 1;
    const launched = boot({ insideTelebirr: false, keep: browser.keep, lock: browser.lock });
    await launched.session.start();
    expect(launched.session.getSnapshot()).toMatchObject({ status: "signed-in" });
    expect(refreshBodies(launched)).toEqual(["mock-refresh-1", "mock-refresh-1"]);
    expect(JSON.parse(browser.keep.getItem(KEPT_STORAGE_KEY)!)).toEqual({
      refreshToken: "mock-refresh-3",
      login,
    });
  });

  it("a launch's retry while another tab's login gets kept: the launch's pair revoked, this tab signed out (review SEC2)", async () => {
    const keep = memoryStorage();
    const lock = <T>(run: () => Promise<T>) => run();
    await signedIn({ keep, lock });
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let refreshes = 0;
    const launched = boot({
      insideTelebirr: false,
      keep,
      lock,
      delay: (path) => (path === "/auth/refresh" && ++refreshes === 2 ? held : undefined),
      answer: (path) => {
        if (path === "/auth/refresh" && refreshes === 1) throw new TypeError("Failed to fetch");
        return undefined;
      },
    });
    const started = launched.session.start();
    await vi.waitFor(() => expect(refreshes).toBe(2)); // the retry is out
    const other = boot({ insideTelebirr: false, keep, lock }); // another tab signs in by phone
    other.session.signIn({
      accessToken: "mock-access-9",
      refreshToken: "mock-refresh-9",
      consentRequired: false,
    });
    release();
    await started;
    expect(launched.session.getSnapshot()).toMatchObject({ status: "anonymous" });
    expect(JSON.parse(keep.getItem(KEPT_STORAGE_KEY)!).refreshToken).toBe("mock-refresh-9");
    await vi.waitFor(() =>
      expect(
        launched.sent
          .filter((request) => request.path === "/auth/logout")
          .map((request) => (JSON.parse(request.body) as { refreshToken: string }).refreshToken),
      ).toEqual(["mock-refresh-2"]),
    );
  });

  it("two tabs still send one refresh at a time: the second waits through the first's retry, then sends its token", async () => {
    let tail: Promise<unknown> = Promise.resolve();
    const lock = <T>(run: () => Promise<T>): Promise<T> => {
      const next = tail.then(run, run);
      tail = next.catch(() => undefined);
      return next;
    };
    const keep = memoryStorage();
    await signedIn({ keep, lock });
    mock.db.auth.loseRefreshAnswers = 1;
    const a = boot({ insideTelebirr: false, keep, lock });
    const b = boot({ insideTelebirr: false, keep, lock });
    await Promise.all([a.session.start(), b.session.start()]);
    // A's send and its retry, then B with the token A's retry issued: never two at once.
    expect(refreshBodies(a)).toEqual(["mock-refresh-1", "mock-refresh-1"]);
    expect(refreshBodies(b)).toEqual(["mock-refresh-3"]);
    expect(a.session.getSnapshot()).toMatchObject({ status: "signed-in" });
    expect(b.session.getSnapshot()).toMatchObject({ status: "signed-in" });
  });
});

// F70: the follow-ups from F63 — a log out in one tab ends the other tabs at once (D7), Try again after a launch's
// 429/503 waits for Retry-After (C2), and a phone sign-in waits for a refresh holding the cross-tab lock (SEC3).
describe("the session's follow-ups (F70)", () => {
  function sharedLock() {
    let tail: Promise<unknown> = Promise.resolve();
    return <T>(run: () => Promise<T>): Promise<T> => {
      const next = tail.then(run, run);
      tail = next.catch(() => undefined);
      return next;
    };
  }
  /** `BroadcastChannel` as one browser's tabs share it: a message reaches every other tab a moment later, never its own. */
  function memoryChannel() {
    const endpoints = new Set<{ listener: (message: unknown) => void }>();
    return (): SessionChannel => {
      const mine = new Set<{ listener: (message: unknown) => void }>();
      return {
        post(message) {
          for (const entry of endpoints)
            if (!mine.has(entry)) queueMicrotask(() => entry.listener(message));
        },
        subscribe(listener) {
          const entry = { listener };
          endpoints.add(entry);
          mine.add(entry);
          return () => {
            endpoints.delete(entry);
            mine.delete(entry);
          };
        },
      };
    };
  }
  const newBrowser = () => ({
    keep: memoryStorage(),
    lock: sharedLock(),
    channel: memoryChannel(),
  });
  type Browser = ReturnType<typeof newBrowser>;
  const tab = (browser: Browser, options: Parameters<typeof boot>[0] = {}) =>
    boot({
      storage: memoryStorage(),
      keep: browser.keep,
      lock: browser.lock,
      channel: browser.channel(),
      insideTelebirr: false,
      ...options,
    });
  const kept = (keep: Storage) => JSON.parse(keep.getItem(KEPT_STORAGE_KEY) ?? "null");
  const refreshes = () => mock.log.filter((entry) => entry.op === "POST /auth/refresh");
  const logouts = () => mock.log.filter((entry) => entry.op === "POST /auth/logout");
  /** The refresh tokens an app sent to `/auth/logout` (the mock's log redacts them). */
  const logoutBodies = (app: ReturnType<typeof boot>) =>
    app.sent
      .filter((request) => request.path === "/auth/logout")
      .map((request) => JSON.parse(request.body) as { refreshToken: string });
  const settle = async () => {
    for (let turn = 0; turn < 50; turn += 1) await new Promise((resolve) => setImmediate(resolve));
  };
  /** Signed in as the mock's first session (its tokens work), by a phone sign-in in a first tab. */
  const signedIn = async (browser = newBrowser()) => {
    mock.db.counters.session = 1;
    const first = tab(browser);
    await first.session.start();
    await first.session.signIn({
      accessToken: "mock-access-1",
      refreshToken: "mock-refresh-1",
      consentRequired: false,
    });
    return { browser, first };
  };

  describe("a log out ends the other tabs at once (F63 D7)", () => {
    it("the other tabs of that login sign out within a moment, with no second /auth/logout", async () => {
      const { browser, first } = await signedIn();
      const second = tab(browser);
      await second.session.start(); // a launch: one refresh with the kept token, the same login
      expect(second.session.getSnapshot()).toMatchObject({ status: "signed-in" });
      await first.session.signOut();
      await settle();
      expect(second.session.getSnapshot()).toMatchObject({ status: "anonymous" });
      expect(await second.session.getToken()).toBeNull();
      expect(logouts()).toHaveLength(1);
      expect(browser.keep.getItem(KEPT_STORAGE_KEY)).toBeNull();
    });

    it("a tab whose launch refresh is out when that login logs out: its answer let go of, signed out, nothing kept (review SEC3)", async () => {
      const browser = newBrowser();
      mock.db.counters.session = 1;
      let releaseLogout!: () => void;
      const logoutHeld = new Promise<void>((resolve) => (releaseLogout = resolve));
      const first = tab(browser, {
        delay: (path) => (path === "/auth/logout" ? logoutHeld : undefined),
      });
      await first.session.start();
      await first.session.signIn({
        accessToken: "mock-access-1",
        refreshToken: "mock-refresh-1",
        consentRequired: false,
      });
      let releaseRefresh!: () => void;
      const refreshHeld = new Promise<void>((resolve) => (releaseRefresh = resolve));
      const second = tab(browser, {
        delay: (path) => (path === "/auth/refresh" ? refreshHeld : undefined),
      });
      const launching = second.session.start();
      await settle(); // its refresh is out
      const loggingOut = first.session.signOut();
      await settle(); // the message is out; the server hasn't seen the log out yet
      releaseRefresh(); // the launch's answer lands first: a new pair for the login that just logged out
      await launching;
      await settle();
      expect(second.session.getSnapshot()).toMatchObject({ status: "anonymous" });
      expect(browser.keep.getItem(KEPT_STORAGE_KEY)).toBeNull();
      releaseLogout();
      await loggingOut;
      await settle();
      expect(logoutBodies(second)).toEqual([{ refreshToken: "mock-refresh-2" }]); // the pair it got, revoked
    });

    it("another login's log out names only its own login (F70; its sign-in ending the kept login is SEC-M1's test)", async () => {
      const { browser } = await signedIn();
      const someoneElse = tab(browser, { storage: memoryStorage() });
      await someoneElse.session.signIn({
        accessToken: "phone-access",
        refreshToken: "phone-refresh",
        consentRequired: false,
      });
      await settle();
      const newLogin = kept(browser.keep).login;
      const posts: unknown[] = [];
      browser.channel().subscribe((message) => posts.push(message));
      await someoneElse.session.signOut();
      await settle();
      expect(posts).toEqual([{ type: "logout", login: newLogin }]);
    });

    it("a message that isn't a log out of this login changes nothing", async () => {
      const { browser, first } = await signedIn();
      // Anything may arrive on the channel (another page of this origin): only a log out of this login counts.
      const post = browser.channel().post as (message: unknown) => void;
      post({ type: "logout" });
      post({ type: "logout", login: "someone-else" });
      post("logout");
      await settle();
      expect(first.session.getSnapshot()).toMatchObject({ status: "signed-in" });
    });
  });

  describe("Try again after a launch's 429 or 503 waits for Retry-After (F63 C2)", () => {
    const limited = (status: number, seconds: number) =>
      raw(
        status,
        coded(status, status === 429 ? "RATE_LIMITED" : "INTERNAL"),
        "application/problem+json",
        {
          "Retry-After": String(seconds),
        },
      );

    it.each([429, 503])(
      "%i, Retry-After 3: Try again is busy until 3 s have passed, then refreshes once",
      async (status) => {
        monotonicClock(); // the server's time counts from its answer: no real time passes here
        const { browser } = await signedIn();
        let answered = 0;
        const launched = tab(browser, {
          answer: (path) =>
            path === "/auth/refresh" && ++answered === 1 ? limited(status, 3) : undefined,
        });
        await launched.session.start();
        expect(launched.session.getSnapshot()).toMatchObject({ status: "error", error: "failed" });
        expect(kept(browser.keep).refreshToken).toBe("mock-refresh-1"); // not used: kept
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
        try {
          let done = false;
          const retried = launched.session.retry().then(() => (done = true));
          await settle();
          await vi.advanceTimersByTimeAsync(2_999);
          expect(answered).toBe(1); // nothing sent before the server's time
          expect(done).toBe(false); // the button stays busy
          // …but nothing else waits on it: a request meanwhile goes without a token at once (review Q3).
          expect(launched.session.pending()).toBeNull();
          await expect(
            Promise.race([launched.session.getToken(), settle().then(() => "blocked")]),
          ).resolves.toBeNull();
          await vi.advanceTimersByTimeAsync(1);
          vi.useRealTimers();
          await retried;
          expect(answered).toBe(2);
          expect(launched.session.getSnapshot()).toMatchObject({ status: "signed-in" });
        } finally {
          vi.useRealTimers();
        }
      },
    );

    it("a sign-in during the wait ends it: no refresh afterwards", async () => {
      const { browser } = await signedIn();
      let answered = 0;
      const launched = tab(browser, {
        answer: (path) =>
          path === "/auth/refresh" && ++answered === 1 ? limited(429, 3) : undefined,
      });
      await launched.session.start();
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      try {
        const retried = launched.session.retry();
        await settle();
        await launched.session.signIn({
          accessToken: "phone-access",
          refreshToken: "phone-refresh",
          consentRequired: false,
        });
        await vi.advanceTimersByTimeAsync(3_000);
        vi.useRealTimers();
        await retried;
        expect(answered).toBe(1);
        expect(await launched.session.getToken()).toBe("phone-access");
      } finally {
        vi.useRealTimers();
      }
    });
  });

  describe("F12h's session minors (F72)", () => {
    it("a sign-in that replaces a kept login signs that login's other tabs out at once (review SEC-N1)", async () => {
      const { browser, first } = await signedIn();
      const second = tab(browser);
      await second.session.start(); // the same login, by its launch refresh
      expect(second.session.getSnapshot()).toMatchObject({ status: "signed-in" });
      await first.session.signIn({
        accessToken: "phone-access",
        refreshToken: "phone-refresh",
        consentRequired: false,
      });
      await settle();
      expect(second.session.getSnapshot()).toMatchObject({ status: "anonymous" });
      expect(await first.session.getToken()).toBe("phone-access");
    });

    it("a tab still waiting for the lock refuses a login logged out meanwhile (review SEC-N2)", async () => {
      const { browser } = await signedIn();
      const { login, refreshToken } = kept(browser.keep);
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      void browser.lock(() => held); // another tab's refresh holds the lock
      const waiting = tab(browser);
      const starting = waiting.session.start(); // its launch waits for the lock
      await settle();
      browser.channel().post({ type: "logout", login }); // that login logged out in another tab
      await settle();
      // A third tab re-kept that login's token before it heard the log out.
      browser.keep.setItem(KEPT_STORAGE_KEY, JSON.stringify({ refreshToken, login }));
      release();
      await starting;
      await settle();
      expect(waiting.session.getSnapshot()).toMatchObject({ status: "anonymous" });
      expect(waiting.sent.filter((request) => request.path === "/auth/refresh")).toHaveLength(0);
    });
  });

  describe("F12i's session minors (F74)", () => {
    it("a sign-in from a tab with no session ends the kept login: its token revoked, its tabs signed out (review SEC-M1)", async () => {
      const { browser, first } = await signedIn();
      const { refreshToken } = kept(browser.keep);
      const fresh = tab(browser, { storage: memoryStorage() }); // a tab with no session of its own
      await fresh.session.signIn({
        accessToken: "phone-access",
        refreshToken: "phone-refresh",
        consentRequired: false,
      });
      await settle();
      expect(logoutBodies(fresh)).toEqual([{ refreshToken }]);
      expect(first.session.getSnapshot()).toMatchObject({ status: "anonymous" });
      expect(kept(browser.keep).refreshToken).toBe("phone-refresh");
      expect(await fresh.session.getToken()).toBe("phone-access");
    });

    it("a reload refuses a login another tab logged out of before its copy was restored (review SEC-M2)", async () => {
      const { browser, first } = await signedIn();
      const { login, refreshToken } = kept(browser.keep);
      const copy = first.storage.getItem(SESSION_STORAGE_KEY);
      // A reload of the first tab: its copy and the kept slot are still there when the log out of its login arrives.
      const storage = memoryStorage();
      storage.setItem(SESSION_STORAGE_KEY, copy!);
      const reloaded = tab(browser, { storage });
      browser.channel().post({ type: "logout", login });
      await settle();
      // A third tab re-kept that login's token before it heard the log out (as SEC-N2's test).
      browser.keep.setItem(KEPT_STORAGE_KEY, JSON.stringify({ refreshToken, login }));
      await reloaded.session.start();
      expect(reloaded.session.getSnapshot()).toMatchObject({ status: "anonymous" });
    });
  });

  describe("a phone sign-in waits for a refresh holding the lock (F63 SEC3)", () => {
    it("during a launch refresh: the sign-in lands after it, and the pair it replaced is revoked", async () => {
      const { browser } = await signedIn();
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      const launched = tab(browser, {
        delay: (path) => (path === "/auth/refresh" ? held : undefined),
      });
      const launch = launched.session.start();
      await settle();
      expect(refreshes()).toHaveLength(0); // held before the mock answers
      const signingIn = launched.session.signIn({
        accessToken: "phone-access",
        refreshToken: "phone-refresh",
        consentRequired: false,
      });
      await settle();
      // Still the launch's turn: the sign-in hasn't written anything yet.
      expect(launched.session.getSnapshot()).toMatchObject({ status: "signing-in" });
      expect(browser.keep.getItem(KEPT_STORAGE_KEY)).toBeNull(); // the launch's token is out (spent while sent)
      release();
      await launch;
      await signingIn;
      await settle();
      expect(await launched.session.getToken()).toBe("phone-access");
      expect(kept(browser.keep)).toEqual({
        refreshToken: "phone-refresh",
        login: expect.any(String),
      });
      // The launch's pair (mock-refresh-2) was replaced in this tab: revoked, never left to linger; the sign-in's own
      // token is never the one sent (review Q1).
      expect(logoutBodies(launched)).toEqual([{ refreshToken: "mock-refresh-2" }]);
    });

    it("a launch that queued behind a sign-in in this tab never touches the sign-in's token (review SEC2)", async () => {
      const browser = newBrowser();
      mock.db.counters.session = 1;
      let holding = false;
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      const first = tab(browser, {
        delay: (path) => (holding && path === "/auth/refresh" ? held : undefined),
      });
      await first.session.start();
      await first.session.signIn({
        accessToken: "mock-access-1",
        refreshToken: "mock-refresh-1",
        consentRequired: false,
      });
      // The first tab's refresh holds the lock, the kept token out of the slot meanwhile.
      holding = true;
      expireSessions();
      const read = first.api.GET("/me");
      await settle();
      // A second tab opens (it waits for that refresh before reading itself as signed out, review C6), and a phone
      // sign-in in it queues for the lock first; its launch refresh comes after.
      const second = tab(browser);
      const starting = second.session.start();
      await settle();
      const signingIn = second.session.signIn({
        accessToken: "phone-access",
        refreshToken: "phone-refresh",
        consentRequired: false,
      });
      release();
      await read;
      await starting;
      await signingIn;
      await settle();
      expect(await second.session.getToken()).toBe("phone-access");
      expect(kept(browser.keep)).toEqual({
        refreshToken: "phone-refresh",
        login: expect.any(String),
      });
      const sentBySecond = second.sent
        .filter((request) => request.path === "/auth/refresh")
        .map((request) => (JSON.parse(request.body) as { refreshToken: string }).refreshToken);
      expect(sentBySecond).not.toContain("phone-refresh");
    });

    it("a phone sign-in after a lost refresh answer revokes the spent token's family too (review SEC4)", async () => {
      mock.db.counters.session = 1;
      const app = boot({ insideTelebirr: false });
      await app.session.start();
      await app.session.signIn({
        accessToken: "mock-access-1",
        refreshToken: "mock-refresh-1",
        consentRequired: false,
      });
      expireSessions();
      loseRefreshTwice(); // the token went out and may have been used: spent
      await app.api.GET("/me").catch(() => undefined);
      await app.session.signIn({
        accessToken: "phone-access",
        refreshToken: "phone-refresh",
        consentRequired: false,
      });
      await settle();
      expect(logoutBodies(app)).toEqual([{ refreshToken: "mock-refresh-1" }]);
    });

    it("an answer without a session still throws at once (the screens show their error line)", async () => {
      const { first } = await signedIn();
      expect(() => first.session.signIn({ accessToken: "x", refreshToken: "" })).toThrow();
    });
  });
});
