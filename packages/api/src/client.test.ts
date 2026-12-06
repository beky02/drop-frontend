import { MutationObserver, QueryClient, onlineManager } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApiClient } from "./client";
import { idempotencyHeader, newIdempotencyKey, type IdempotencyKey } from "./idempotency";
import type { Schemas } from "./index";
import { ApiError, unwrap } from "./problem";
import { queryClientConfig } from "./query-client";
import { isOutcomeUnknown, shouldRetryMutation, shouldRetryQuery } from "./retry";

const BASE = "http://api.test/v1";
const DROP_ID = "6f1c2a7e-3b4d-4c5e-8f90-1a2b3c4d5e6f";
// Design sample data: Selam_42 with ETB 85, joining an ETB 10 drop.
const me = {
  userId: "0d9b6c1e-5f3a-4b2c-9e8d-7a6f5e4d3c2b",
  handle: "Selam_42",
  displayName: null, // a phone account (phase 1): no telebirr KYC name
  phoneMasked: "+251 9•• ••• •42",
  kycLevel: 1,
  consentVersion: "2026-11-19",
  consentRequired: false,
  currentConsentVersion: "2026-11-19",
  entryFeeAcknowledged: false, // 0.13.18 (B20b): required
  preferences: {
    locale: "am",
    showMaskedPhone: false,
    remindersEnabled: true,
    smsReminders: false,
    newDropAlerts: false,
    homeChecklistHidden: false,
  },
  limits: {
    dailyLimitSantim: 30000,
    monthlyLimitSantim: 200000,
    todaySpentSantim: 0,
    monthSpentSantim: 0,
    pendingDailyLimitSantim: null,
    pendingMonthlyLimitSantim: null,
    pendingEffectiveAt: null,
  },
  breakUntil: null,
  excludedUntil: null,
  freeTokens: 0,
  unreadNotifications: 0, // required since 0.13.19 (B22a)
  // Required since 0.13.26 (B22d).
  phoneMaskedOwn: "+251 9•• ••• 142",
  verification: "SMS",
  pendingClaim: null,
  handleChangeableAt: "2026-11-20T09:00:00.000Z",
  // Required since 0.13.29 (B22e).
  stats: { dropsJoined: 0, wins: 0, monthWins: 0 },
  onboarding: { dropJoined: false, checklistHidden: false },
  openPollChoice: null, // required since 0.13.44 (B34b)
} satisfies Schemas["Me"];
const wallet = {
  balanceSantim: 8500,
  balanceCapSantim: 100000,
  freeTokens: 0,
  todaySpentSantim: 0,
  dailyLimitSantim: 30000,
  waitingTopupSantim: 0,
  topupRoomSantim: 91500,
} satisfies Schemas["Wallet"];
const joined = {
  dropId: DROP_ID,
  entryFeeSantim: 1000,
  balanceAfterSantim: 7500,
  registeredAt: "2026-11-19T16:00:00.000Z",
} satisfies Schemas["JoinResult"];
const problem = (status: number, code: string, title: string) =>
  HttpResponse.json(
    { type: `https://drop.et/problems/${code.toLowerCase()}`, title, status, code },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );

let token: string | null = "access-1";
// Created before MSW starts on purpose: the client must look fetch up per request, or it would bypass
// MSW's interceptor (openapi-fetch captures globalThis.fetch at creation by default).
const api = createApiClient({ baseUrl: BASE, getToken: () => token });

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  token = "access-1";
  onlineManager.setOnline(true);
});
afterAll(() => server.close());

/** Records one header of every request to `url` and answers with `reply`. */
function record(method: "get" | "post", url: string, header: string, reply: () => Response) {
  const seen: (string | null)[] = [];
  server.use(
    http[method](url.startsWith("http") ? url : `${BASE}${url}`, ({ request }) => {
      seen.push(request.headers.get(header));
      return reply();
    }),
  );
  return seen;
}

const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => {
      throw new Error("expected the request to fail");
    },
    (error: unknown) => error as ApiError,
  );

describe("createApiClient", () => {
  it("sends the bearer token getToken returns, read on every request", async () => {
    const seen = record("get", "/me", "Authorization", () => HttpResponse.json(me));

    await api.GET("/me");
    token = "access-2";
    await api.GET("/me");

    expect(seen).toEqual(["Bearer access-1", "Bearer access-2"]);
  });

  it("accepts an async getToken", async () => {
    const seen = record("get", "/wallet", "Authorization", () => HttpResponse.json(wallet));
    const asyncApi = createApiClient({ baseUrl: BASE, getToken: async () => "access-async" });

    await asyncApi.GET("/wallet");

    expect(seen).toEqual(["Bearer access-async"]);
  });

  it("sends no Authorization header without a token (spectator)", async () => {
    token = null;
    const seen = record("post", "/live/ticket", "Authorization", () =>
      HttpResponse.json({ ticket: "t", url: "wss://x/v1/live", expiresAt: joined.registeredAt }),
    );

    await api.POST("/live/ticket");

    expect(seen).toEqual([null]);
  });

  it("never sends the token to another host (a per-request baseUrl)", async () => {
    const seen = record("get", "https://elsewhere.test/v1/me", "Authorization", () =>
      HttpResponse.json(me),
    );
    const lookalike = record("get", "http://api.test/v1evil/me", "Authorization", () =>
      HttpResponse.json(me),
    );

    await api.GET("/me", { baseUrl: "https://elsewhere.test/v1" });
    await api.GET("/me", { baseUrl: "http://api.test/v1evil" });

    expect(seen).toEqual([null]);
    expect(lookalike).toEqual([null]);
  });

  it("refuses a path param that would leave its path ('..', '.', empty)", async () => {
    const reached: string[] = [];
    server.use(
      http.all(`${BASE}/*`, ({ request }) => {
        reached.push(request.url);
        return HttpResponse.json({});
      }),
    );

    for (const dropId of ["..", ".", ""]) {
      const error = await failure(
        unwrap(
          api.POST("/drops/{dropId}/registrations", {
            params: { path: { dropId }, header: idempotencyHeader(newIdempotencyKey()) },
          }),
        ),
      );
      expect(error.problem, JSON.stringify(dropId)).toEqual({ code: "UNKNOWN" });
    }
    expect(reached).toEqual([]);
  });

  it("sends the caller's Idempotency-Key unchanged", async () => {
    const key = newIdempotencyKey();
    const seen = record(
      "post",
      "/me/consent",
      "Idempotency-Key",
      () => new HttpResponse(null, { status: 204 }),
    );

    await unwrap(
      api.POST("/me/consent", {
        params: { header: idempotencyHeader(key) },
        body: { version: "2026-11-19", isAdult: true },
      }),
    );

    expect(seen).toEqual([key]);
  });

  it("unwrap gives the typed body, or an ApiError with the contract code", async () => {
    server.use(
      http.post(`${BASE}/drops/:dropId/registrations`, () =>
        HttpResponse.json(joined, { status: 201 }),
      ),
      http.get(`${BASE}/drops/:dropId`, () => problem(404, "NOT_FOUND", "Not found")),
    );

    const result = await unwrap(
      api.POST("/drops/{dropId}/registrations", {
        params: { path: { dropId: DROP_ID }, header: idempotencyHeader(newIdempotencyKey()) },
      }),
    );
    expect(result.balanceAfterSantim).toBe(7500);

    const error = await failure(
      unwrap(api.GET("/drops/{dropId}", { params: { path: { dropId: DROP_ID } } })),
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error.problem).toEqual({ code: "NOT_FOUND", status: 404, title: "Not found" });
  });
});

describe("NETWORK means fetch got no answer; anything else is not a glitch", () => {
  it("a fetch failure is NETWORK, with its cause", async () => {
    server.use(http.get(`${BASE}/me`, () => HttpResponse.error()));

    const error = await failure(unwrap(api.GET("/me")));

    expect(error.problem).toEqual({ code: "NETWORK" });
    expect(error.cause).toBeInstanceOf(Error);
    expect(shouldRetryQuery(0, error)).toBe(true);
  });

  it("a failing getToken is UNKNOWN with its cause, and is not retried", async () => {
    const reason = new Error("refresh failed");
    const broken = createApiClient({
      baseUrl: BASE,
      getToken: () => {
        throw reason;
      },
    });
    server.use(http.get(`${BASE}/me`, () => HttpResponse.json(me)));

    const error = await failure(unwrap(broken.GET("/me")));

    expect(error.problem).toEqual({ code: "UNKNOWN" });
    expect(error.cause).toBe(reason);
    expect(shouldRetryQuery(0, error)).toBe(false);
    expect(shouldRetryMutation(0, error)).toBe(false);
  });

  it("a 2xx whose body can't be read is UNKNOWN, not NETWORK", async () => {
    server.use(
      http.get(
        `${BASE}/me`,
        () => new HttpResponse("<html>", { headers: { "Content-Type": "application/json" } }),
      ),
    );

    const error = await failure(unwrap(api.GET("/me")));

    expect(error.problem).toEqual({ code: "UNKNOWN" });
    expect(shouldRetryQuery(0, error)).toBe(false);
  });
});

describe("queryClientConfig: offline fails fast instead of pausing", () => {
  const within = <T>(promise: Promise<T>) =>
    Promise.race([promise, new Promise<"paused">((r) => setTimeout(() => r("paused"), 1000))]);

  it("a query gets NETWORK (G3) instead of a skeleton that never ends", async () => {
    onlineManager.setOnline(false);
    server.use(http.get(`${BASE}/me`, () => HttpResponse.error()));
    const client = new QueryClient(queryClientConfig());

    const result = await within(
      client
        .fetchQuery({ queryKey: ["me"], queryFn: () => unwrap(api.GET("/me")), retryDelay: 0 })
        .catch((e: unknown) => e),
    );

    expect(result).toBeInstanceOf(ApiError);
    expect((result as ApiError).problem).toEqual({ code: "NETWORK" });
  });

  it("a chargeable action gets its answer instead of firing on its own later", async () => {
    onlineManager.setOnline(false);
    const seen = record("post", "/drops/:dropId/registrations", "Idempotency-Key", () =>
      HttpResponse.error(),
    );
    const observer = new MutationObserver(new QueryClient(queryClientConfig()), {
      mutationFn: (key: IdempotencyKey) =>
        unwrap(
          api.POST("/drops/{dropId}/registrations", {
            params: { path: { dropId: DROP_ID }, header: idempotencyHeader(key) },
          }),
        ),
      retry: shouldRetryMutation,
      retryDelay: 0,
    });

    const key = newIdempotencyKey();
    const result = await within(observer.mutate(key).catch((e: unknown) => e));

    expect((result as ApiError).problem).toEqual({ code: "NETWORK" });
    expect(seen).toEqual([key, key]);
  });
});

describe("one key per action, reused on its retry (CLAUDE.md rule 5)", () => {
  type JoinVars = { dropId: string; key: IdempotencyKey };
  const join = () =>
    new MutationObserver(new QueryClient(queryClientConfig()), {
      // The key travels in the mutation variables, so TanStack's retry re-sends the same one.
      mutationFn: ({ dropId, key }: JoinVars) =>
        unwrap(
          api.POST("/drops/{dropId}/registrations", {
            params: { path: { dropId }, header: idempotencyHeader(key) },
          }),
        ),
      retry: shouldRetryMutation,
      retryDelay: 0,
    });

  it("a retried action re-sends its key; the next action gets a new one", async () => {
    let calls = 0;
    const seen = record("post", "/drops/:dropId/registrations", "Idempotency-Key", () =>
      ++calls === 1 ? HttpResponse.error() : HttpResponse.json(joined, { status: 201 }),
    );
    const observer = join();

    const tap = newIdempotencyKey(); // created when the user taps
    await expect(observer.mutate({ dropId: DROP_ID, key: tap })).resolves.toEqual(joined);
    expect(seen).toEqual([tap, tap]); // network failure, then the retry with the same key

    const nextTap = newIdempotencyKey();
    await observer.mutate({ dropId: DROP_ID, key: nextTap });
    expect(seen).toEqual([tap, tap, nextTap]);
    expect(nextTap).not.toBe(tap);
  });

  it("does not retry an action the server rejected (409), and its outcome is known", async () => {
    const seen = record("post", "/drops/:dropId/registrations", "Idempotency-Key", () =>
      problem(409, "JOIN_CLOSED", "Joining closed"),
    );

    const error = await failure(join().mutate({ dropId: DROP_ID, key: newIdempotencyKey() }));

    expect(error.problem).toMatchObject({ code: "JOIN_CLOSED", status: 409 });
    expect(seen).toHaveLength(1);
    expect(isOutcomeUnknown(error)).toBe(false); // a definitive answer: the next tap is a new action
  });

  it.each([
    ["no answer twice (NETWORK)", () => HttpResponse.error(), 2],
    ["a gateway 504 (UNKNOWN)", () => new HttpResponse("Gateway timeout", { status: 504 }), 1],
    // Contract 0.1.1: an unhandled server error answers with code INTERNAL; it may have committed first.
    [
      "an unhandled server error (INTERNAL 500)",
      () => problem(500, "INTERNAL", "Internal error"),
      1,
    ],
  ])(
    "after %s the outcome is unknown: Try again re-sends the same variables, so the same key",
    async (_case, fail, attempts) => {
      let calls = 0;
      const seen = record("post", "/drops/:dropId/registrations", "Idempotency-Key", () =>
        ++calls <= attempts ? fail() : HttpResponse.json(joined, { status: 200 }),
      );
      const observer = join();
      const key = newIdempotencyKey();

      const error = await failure(observer.mutate({ dropId: DROP_ID, key }));
      expect(isOutcomeUnknown(error)).toBe(true);

      // "Try again" on G3 or the generic error: the same action, not a new tap.
      const again = observer.getCurrentResult().variables!;
      await expect(observer.mutate(again)).resolves.toEqual(joined);
      expect(seen).toEqual(Array(attempts + 1).fill(key));
    },
  );
});

describe("ready (mock mode waits for the MSW worker)", () => {
  it("waits for ready before every request", async () => {
    const order: string[] = [];
    let open!: () => void;
    const gate = new Promise<void>((resolve) => (open = resolve));
    server.use(
      http.get(`${BASE}/me`, () => {
        order.push("request");
        return HttpResponse.json(me);
      }),
    );
    const gated = createApiClient({
      baseUrl: BASE,
      getToken: () => token,
      ready: () => {
        order.push("ready?");
        return gate;
      },
    });

    const pending = gated.GET("/me");
    await vi.waitFor(() => expect(order).toEqual(["ready?"]));
    expect(order).toEqual(["ready?"]); // the request waits on the gate: nothing is sent while the worker starts
    open();
    await pending;
    await gated.GET("/me");
    expect(order).toEqual(["ready?", "request", "ready?", "request"]);
  });

  it("a ready that rejects fails the request as UNKNOWN without sending it", async () => {
    const seen = record("get", "/me", "Authorization", () => HttpResponse.json(me));
    const cause = new Error("the mock worker didn't start");
    const broken = createApiClient({
      baseUrl: BASE,
      getToken: () => token,
      ready: () => Promise.reject(cause),
    });

    const error = await failure(unwrap(broken.GET("/me")));

    expect(error.problem).toEqual({ code: "UNKNOWN" });
    expect(error.cause).toBe(cause);
    expect(seen).toEqual([]);
  });
});
