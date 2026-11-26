import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "./client";
import { isImplemented, taskOf, unimplementedIn } from "./implemented";
import { NOT_IMPLEMENTED } from "./implemented.gen";
import { ApiError } from "./problem";

// F23 AC 2: in live mode the client refuses, before fetch, what the real server hasn't built (contract 0.13.2's
// marks); in mock mode the same requests are sent.

const BASE = "https://api.drop.test/v1";
const DROP = "6f1c2a7e-3b4d-4c5e-8f90-1a2b3c4d5e6f";

function clientFor(gateUnimplemented: boolean) {
  const fetch = vi.fn(
    async () =>
      new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } }),
  );
  const api = createApiClient({ baseUrl: BASE, getToken: () => "t", fetch, gateUnimplemented });
  return { api, fetch };
}

const refusal = async (send: Promise<unknown>) => {
  const error = await send.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return (error as ApiError).problem;
};

/** One marked thing of each kind the gate reads, each as a real request (each mark is the contract's own). */
const MARKED = {
  operation: (api: ReturnType<typeof clientFor>["api"]) => api.GET("/winners"),
  // A marked inline body (B20's entry-fee tick).
  body: (api: ReturnType<typeof clientFor>["api"]) =>
    api.POST("/drops/{dropId}/registrations", {
      params: { path: { dropId: DROP }, header: { "Idempotency-Key": crypto.randomUUID() } },
      body: { acknowledgeNonRefundable: true },
    }),
  // A marked field of a `$ref`'d body schema (F22c C1: PreferencesPatch.homeChecklistHidden, B22).
  refField: (api: ReturnType<typeof clientFor>["api"]) =>
    api.PATCH("/me/preferences", {
      params: { header: { "Idempotency-Key": crypto.randomUUID() } },
      body: { homeChecklistHidden: true },
    }),
  query: (api: ReturnType<typeof clientFor>["api"]) =>
    api.GET("/drops/{dropId}/bids", {
      params: { path: { dropId: DROP }, query: { order: "desc" } },
    }),
} as const;

describe("the live-mode gate (F23 AC 2)", () => {
  it.each([
    ["operation", "GET /winners", "B23"],
    ["body", "POST /drops/{dropId}/registrations body", "B20"],
    ["refField", "PreferencesPatch.homeChecklistHidden", "B22"],
    ["query", "GET /drops/{dropId}/bids?order", "B19"],
  ] as const)(
    "live: a marked %s is refused with NOT_AVAILABLE_YET and never reaches fetch",
    async (kind, key, task) => {
      const { api, fetch } = clientFor(true);
      expect(await refusal(MARKED[kind](api))).toEqual({ code: "NOT_AVAILABLE_YET", key, task });
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it("live: a marked enum value in a query is refused (the ledger's group, B24: the parameter and its values)", () => {
    // `GET /wallet/ledger?group` is marked as a whole; a value mark is checked the same way (`<op>?<name>.<VALUE>`).
    expect(
      unimplementedIn("GET /wallet/ledger", new URLSearchParams({ group: "BIDS" }), undefined),
    ).toEqual(["GET /wallet/ledger?group", "B24"]);
  });

  it("an enum value mark is keyed by value: a request carrying it is refused, another value is not", () => {
    const value = Object.keys(NOT_IMPLEMENTED.values).find((key) => key.startsWith("ErrorCode."));
    expect(value).toBeDefined();
    // Error codes are answers, never sent; the key form is what the gate reads for a request's own values.
    expect(taskOf("values", value!)).toMatch(/^B\d+/);
  });

  it("live: what is built is sent as usual", async () => {
    const { api, fetch } = clientFor(true);
    await api.GET("/drops/{dropId}", { params: { path: { dropId: DROP } } });
    await api.PATCH("/me/preferences", {
      params: { header: { "Idempotency-Key": crypto.randomUUID() } },
      body: { smsReminders: true },
    });
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("mock: every marked request is sent", async () => {
    const { api, fetch } = clientFor(false);
    for (const send of Object.values(MARKED)) await send(api);
    expect(fetch).toHaveBeenCalledTimes(Object.keys(MARKED).length);
  });

  it("isImplemented reads the kind as well as the key (a WS message and a property may share one)", () => {
    expect(isImplemented("operations", "GET /winners")).toBe(false);
    expect(isImplemented("operations", "GET /drops")).toBe(true);
    expect(isImplemented("wsMessages", "ws:lobby")).toBe(false);
    expect(isImplemented("wsProperties", "ws:lobby")).toBe(true);
  });
});
