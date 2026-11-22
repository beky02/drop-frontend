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
import { SESSION_STORAGE_KEY, type Session } from "./session";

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
const coded = (code: string) =>
  JSON.stringify({ type: "about:blank", title: code, status: 429, code });
/** telebirr's next code waits for the test. */
function holdTheCode(bridge: MockTelebirr) {
  let answer = () => {};
  let wasAsked = () => {};
  const held = new Promise<void>((resolve) => (answer = resolve));
  const asked = new Promise<void>((resolve) => (wasAsked = resolve));
  const getAuthCode = bridge.getAuthCode.bind(bridge);
  bridge.getAuthCode = async () => {
    wasAsked();
    await held;
    return getAuthCode();
  };
  return { asked, answer };
}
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
    mock.use("refresh:NETWORK", { once: true });

    const error = await unwrap(api.GET("/me")).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(toProblem(error).code).toBe("NETWORK");
    expect(session.getSnapshot().status).toBe("signed-in"); // a blip doesn't replace the screen
    expect(stored(storage)).toBeNull(); // the token may have been used: a reload mustn't send it again
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
  });

  it("a 401 from /auth/refresh itself never starts another refresh", async () => {
    const { api, session } = boot();
    await session.start();
    // The session's own refresh token, sent twice through the app's client: the reuse answers 401.
    const reused = await api.POST("/auth/refresh", { body: { refreshToken: "mock-refresh-1" } });
    expect(reused.response.status).toBe(200);
    const again = await api.POST("/auth/refresh", { body: { refreshToken: "mock-refresh-1" } });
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
    ["429 RATE_LIMITED", () => problem(429, "RATE_LIMITED"), 1000],
    [
      "429 RATE_LIMITED without a readable Retry-After",
      () => raw(429, coded("RATE_LIMITED"), "application/problem+json"),
      1000, // the default wait, as rateLimitDelayMs's
    ],
    [
      "429 RATE_LIMITED with Retry-After 30",
      () => raw(429, coded("RATE_LIMITED"), "application/problem+json", { "Retry-After": "30" }),
      30_000,
    ],
    ["503 INTERNAL with Retry-After", () => busy(), 2000],
  ])(
    "a refresh answered %s keeps the session and the token (not used), never resent before Retry-After",
    async (_, refused, waitMs) => {
      const clock = monotonicClock();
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

      const refreshes = () => sent.filter((r) => r.path === "/auth/refresh").map((r) => r.body);
      for (const round of [1, 2]) {
        clock.advance(waitMs - 1);
        expect((await api.GET("/me")).response.status).toBe(401); // too early: its 401, nothing sent
        expect(refreshes()).toHaveLength(round);
        clock.advance(1);
        await api.GET("/me"); // the delay is over: that same token again, once
        expect(refreshes()).toHaveLength(round + 1);
      }
      expect(new Set(refreshes()).size).toBe(1);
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
      () => raw(429, coded("RATE_LIMITED"), "application/json", { "Retry-After": "2" }),
    ],
    [
      "503 INTERNAL with Retry-After as text",
      () => raw(503, coded("INTERNAL"), "text/plain", { "Retry-After": "2" }),
    ],
    ...NOT_A_SESSION.map(([name, answer]): [string, () => Response] => [`2xx ${name}`, answer]),
  ])(
    "a refresh answered %s: the request gets its own 401 and the token is spent; the next 401 signs in (F05d)",
    async (_, failed) => {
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
      // One send of the request, one of the token: nothing is sent again (S4).
      expect(sent.map((r) => r.path)).toEqual(["/auth/telebirr", "/me", "/auth/refresh"]);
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

describe("a refresh token that may have been used (F05d; contract: never sent twice)", () => {
  /** The server rotated the first session's refresh token, and its answer never arrived. */
  const loseRefreshAnswer = () => {
    expireSessions();
    mock.db.auth.usedRefreshTokens.push("mock-refresh-1");
    mock.use("refresh:NETWORK", { once: true });
  };

  it("a refresh whose answer was lost is never sent again: the next 401 signs in with a new code", async () => {
    const { api, session, storage, bridge } = boot();
    await session.start();
    loseRefreshAnswer();
    await expect(unwrap(api.GET("/me"))).rejects.toMatchObject({ problem: { code: "NETWORK" } });

    expect((await api.GET("/me")).response.status).toBe(401);
    expect(count("POST /auth/refresh")).toBe(1);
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

  it("a request made during the spent token's sign-in waits for it, then gets its own 401 (E6)", async () => {
    const { api, session, sent, bridge } = boot();
    await session.start();
    loseRefreshAnswer();
    await api.GET("/me").catch(() => undefined);
    const telebirr = holdTheCode(bridge as MockTelebirr);
    const me = api.GET("/me");
    await telebirr.asked;
    const wallet = api.GET("/wallet");
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(sent.map((r) => r.path)).not.toContain("/wallet"); // it waits
    telebirr.answer();
    await me;
    expect((await wallet).response.status).toBe(401);
    expect(sent.filter((r) => r.path === "/wallet").map((r) => r.authorization)).toEqual([
      "Bearer mock-access-1",
    ]);
    expect(count("POST /auth/telebirr")).toBe(2);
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
      mock.use("refresh:NETWORK", { once: true });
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

describe("a 401 already on its way when the refresh failed (F05e SEC4)", () => {
  it.each([
    ["gets no answer", () => void mock.use("refresh:NETWORK", { once: true })],
    ["answers 422", () => void mock.use("refresh:VALIDATION", { once: true })],
    ["answers without a session", () => undefined],
  ])(
    "a refresh that %s: it comes back as it is; only a later request's 401 signs in",
    async (how, arrange) => {
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      const { api, session, bridge, sent } = boot({
        delay: (path) => (path === "/wallet" ? held : undefined),
        answer: (path) =>
          how === "answers without a session" && path === "/auth/refresh"
            ? new Response(null, { status: 204 })
            : undefined,
      });
      await session.start();
      expireSessions();
      const wallet = api.GET("/wallet"); // sent, its 401 still on the way
      await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/wallet"));
      arrange();
      await api.GET("/me").catch(() => undefined);
      release();

      expect((await wallet).response.status).toBe(401);
      expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
      expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
      await api.GET("/me"); // sent after the failure: its 401 proves the network is back
      expect((bridge as MockTelebirr).calls.getAuthCode).toBe(2);
    },
  );

  it("a 401 that arrives while the refresh runs shares it, and no sign-in follows", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    let releaseWallet = () => {};
    const heldWallet = new Promise<void>((resolve) => (releaseWallet = resolve));
    const { api, session, bridge, sent } = boot({
      delay: (path) =>
        path === "/auth/refresh" ? held : path === "/wallet" ? heldWallet : undefined,
    });
    await session.start();
    expireSessions();
    mock.use("refresh:NETWORK", { once: true });
    const wallet = api.GET("/wallet").catch((error: unknown) => toProblem(error).code);
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/wallet"));
    const me = api.GET("/me").catch((error: unknown) => toProblem(error).code);
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/auth/refresh"));
    releaseWallet();
    await vi.waitFor(() => expect(count("GET /wallet")).toBe(1));
    await new Promise((resolve) => setTimeout(resolve, 10)); // its 401 reached the session
    release();
    expect(await Promise.all([me, wallet])).toEqual(["NETWORK", "NETWORK"]);
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(1);
  });
});

describe("a spent token's sign-in hands over when it has answered (F05e G1)", () => {
  /** A refresh that got no answer: signed in, the token spent. */
  async function spent(bridge = createMockTelebirr()) {
    const app = boot({ bridge });
    await app.session.start();
    expireSessions();
    mock.use("refresh:NETWORK", { once: true });
    await app.api.GET("/me").catch(() => undefined);
    const published: string[] = [];
    app.session.subscribe(() => {
      const { status, identity } = app.session.getSnapshot();
      published.push(`${status} ${identity}`);
    });
    return { ...app, bridge, published };
  }

  it("nothing changes while telebirr works; its answer is one hand-over in one publish", async () => {
    const { api, session, storage, bridge, published } = await spent();
    const telebirr = holdTheCode(bridge);
    const me = api.GET("/me");
    await telebirr.asked;

    expect(published).toEqual([]);
    expect(session.getSnapshot()).toEqual({
      status: "signed-in",
      consentRequired: false,
      identity: 0,
    });
    expect(session.pending()).not.toBeNull(); // the ticket's timeout waits for it
    expect(stored(storage)).toBeNull();

    telebirr.answer();
    expect((await me).response.status).toBe(401);
    expect(published).toEqual(["signed-in 1"]);
    expect(stored(storage)).toMatchObject({ accessToken: "mock-access-2" });
  });

  it("the next person's consent state comes with the hand-over, never before it", async () => {
    const { api, bridge, session } = await spent();
    mock.db.me.consentVersion = null; // whoever signs in next hasn't consented
    const seen: string[] = [];
    session.subscribe(() => {
      const { identity, consentRequired } = session.getSnapshot();
      seen.push(`${identity} ${consentRequired}`);
    });
    const telebirr = holdTheCode(bridge);
    const me = api.GET("/me");
    await telebirr.asked;
    expect(seen).toEqual([]);
    telebirr.answer();
    await me;
    expect(seen).toEqual(["1 true"]);
  });

  it("parallel 401s share that one sign-in", async () => {
    const { api, bridge } = await spent();
    await Promise.all([api.GET("/me"), api.GET("/wallet"), api.GET("/me")]);
    expect(bridge.calls.getAuthCode).toBe(2);
  });

  it("an exchange without an answer keeps the screen and the spent token; the next 401 asks again", async () => {
    const { api, session, storage, bridge, published } = await spent();
    mock.use("auth:NETWORK", { once: true });
    await expect(unwrap(api.GET("/me"))).rejects.toMatchObject({ problem: { code: "NETWORK" } });

    expect(published).toEqual([]);
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
    await expect(session.getToken()).resolves.toBe("mock-access-1");
    expect(stored(storage)).toBeNull();

    expect((await api.GET("/me")).response.status).toBe(401);
    expect(count("POST /auth/refresh")).toBe(1); // the token is never sent again
    expect(bridge.calls.getAuthCode).toBe(3);
    expect(published).toEqual(["signed-in 1"]);
  });

  it("a 401 already on its way when that exchange failed starts no other sign-in", async () => {
    let release = () => {};
    const held = new Promise<void>((resolve) => (release = resolve));
    const { api, session, sent, bridge } = boot({
      delay: (path) => (path === "/wallet" ? held : undefined),
    });
    await session.start();
    expireSessions();
    mock.use("refresh:NETWORK", { once: true });
    await api.GET("/me").catch(() => undefined);
    const wallet = api.GET("/wallet"); // sent after the refresh failed
    await vi.waitFor(() => expect(sent.map((r) => r.path)).toContain("/wallet"));
    mock.use("auth:NETWORK", { once: true });
    await api.GET("/me").catch(() => undefined); // the sign-in: no answer
    release();
    expect((await wallet).response.status).toBe(401);
    expect((bridge as MockTelebirr).calls.getAuthCode).toBe(2);
    expect(session.getSnapshot()).toMatchObject({ status: "signed-in", identity: 0 });
  });

  it("exchanges without an answer count to the limit", async () => {
    const { api, session, bridge } = await spent();
    mock.use("auth:NETWORK");
    for (let attempt = 0; attempt < 6; attempt += 1) await api.GET("/me").catch(() => undefined);
    expect(bridge.calls.getAuthCode).toBe(1 + 3);
    expect(session.getSnapshot()).toMatchObject({ status: "error", error: "failed", identity: 1 });
  });

  it.each([
    ["no telebirr here", (b: MockTelebirr) => (b.isInTelebirr = () => false), "anonymous 1"],
    ["declined", (b: MockTelebirr) => (b.authOutcome = "cancelled"), "error 1"],
    ["refused", () => mock.use("auth:UNAUTHENTICATED", { once: true }), "error 1"],
  ])("%s: the hand-over, once, with the answer", async (_, arrange, expected) => {
    const { api, session, storage, bridge, published } = await spent();
    arrange(bridge);
    expect((await api.GET("/me")).response.status).toBe(401);
    expect(published).toEqual([expected]);
    await expect(session.getToken()).resolves.toBeNull();
    expect(stored(storage)).toBeNull();
  });

  it("consent recorded during the sign-in never writes the spent token back", async () => {
    const { api, session, storage, bridge } = await spent();
    const telebirr = holdTheCode(bridge);
    const me = api.GET("/me");
    await telebirr.asked;
    session.requireConsent();
    session.markConsented();
    expect(stored(storage)).toBeNull();
    telebirr.answer();
    await me;
  });
});
