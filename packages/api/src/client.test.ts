import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "./client";
import { idempotencyHeader, newIdempotencyKey, type IdempotencyKey } from "./idempotency";
import { ApiError, unwrap } from "./problem";
import { shouldRetryMutation } from "./retry";
import type { components } from "./schema";

const BASE = "http://api.test/v1";
const DROP_ID = "6f1c2a7e-3b4d-4c5e-8f90-1a2b3c4d5e6f";
const joined: components["schemas"]["JoinResult"] = {
  dropId: DROP_ID,
  entryFeeSantim: 1000,
  balanceAfterSantim: 7500,
  registeredAt: "2026-11-19T16:00:00.000Z",
};

let token: string | null = "access-1";
// Created before MSW starts on purpose: the client must look fetch up per request, or it would bypass
// MSW's interceptor (openapi-fetch captures globalThis.fetch at creation by default).
const api = createApiClient({ baseUrl: BASE, getToken: () => token });

const server = setupServer();
beforeAll(() => server.listen({ onUnhandledFrame: "error" }));
afterEach(() => {
  server.resetHandlers();
  token = "access-1";
});
afterAll(() => server.close());

/** Records one header of every request to `path` and answers with `reply`. */
function record(method: "get" | "post", path: string, header: string, reply: () => Response) {
  const seen: (string | null)[] = [];
  server.use(
    http[method](`${BASE}${path}`, ({ request }) => {
      seen.push(request.headers.get(header));
      return reply();
    }),
  );
  return seen;
}

describe("createApiClient", () => {
  it("sends the bearer token getToken returns, read on every request", async () => {
    const seen = record("get", "/me", "Authorization", () => HttpResponse.json({}));

    await api.GET("/me");
    token = "access-2";
    await api.GET("/me");

    expect(seen).toEqual(["Bearer access-1", "Bearer access-2"]);
  });

  it("accepts an async getToken", async () => {
    const seen = record("get", "/wallet", "Authorization", () => HttpResponse.json({}));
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
      http.get(`${BASE}/drops/:dropId`, () =>
        HttpResponse.json(
          {
            type: "https://drop.et/problems/not-found",
            title: "Not found",
            status: 404,
            code: "NOT_FOUND",
          },
          { status: 404, headers: { "Content-Type": "application/problem+json" } },
        ),
      ),
    );

    const result = await unwrap(
      api.POST("/drops/{dropId}/registrations", {
        params: { path: { dropId: DROP_ID }, header: idempotencyHeader(newIdempotencyKey()) },
      }),
    );
    expect(result.balanceAfterSantim).toBe(7500);

    const thrown = await unwrap(
      api.GET("/drops/{dropId}", { params: { path: { dropId: DROP_ID } } }),
    ).catch((e: unknown) => e);
    expect(thrown).toBeInstanceOf(ApiError);
    expect((thrown as ApiError).problem).toEqual({
      code: "NOT_FOUND",
      status: 404,
      title: "Not found",
    });
  });
});

describe("one key per action, reused on its retry (CLAUDE.md rule 5)", () => {
  type JoinVars = { dropId: string; key: IdempotencyKey };
  const join = () =>
    new MutationObserver(new QueryClient(), {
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

  it("does not retry an action the server rejected (409)", async () => {
    const seen = record("post", "/drops/:dropId/registrations", "Idempotency-Key", () =>
      HttpResponse.json(
        {
          type: "https://drop.et/problems/join-closed",
          title: "Joining closed",
          status: 409,
          code: "JOIN_CLOSED",
        },
        { status: 409, headers: { "Content-Type": "application/problem+json" } },
      ),
    );

    const thrown = await join()
      .mutate({ dropId: DROP_ID, key: newIdempotencyKey() })
      .catch((e: unknown) => e);

    expect((thrown as ApiError).problem).toMatchObject({ code: "JOIN_CLOSED", status: 409 });
    expect(seen).toHaveLength(1);
  });
});
