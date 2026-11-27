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
  // A marked query parameter (B24's ledger filter; 0.13.9 built the bid log's `order`, which this used to be).
  query: (api: ReturnType<typeof clientFor>["api"]) =>
    api.GET("/wallet/ledger", { params: { query: { group: "BIDS" } } }),
} as const;

describe("the live-mode gate (F23 AC 2)", () => {
  it.each([
    ["operation", "GET /winners", "B23"],
    ["body", "POST /drops/{dropId}/registrations body", "B20"],
    ["refField", "PreferencesPatch.homeChecklistHidden", "B22"],
    ["query", "GET /wallet/ledger?group", "B24"],
  ] as const)(
    "live: a marked %s is refused with NOT_AVAILABLE_YET and never reaches fetch",
    async (kind, key, task) => {
      const { api, fetch } = clientFor(true);
      expect(await refusal(MARKED[kind](api))).toEqual({ code: "NOT_AVAILABLE_YET", key, task });
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  // The enum-value cases are implemented-values.test.ts's (a marks table with value marks: 0.13.2 has none a request
  // sends). This one is a whole query parameter, through unimplementedIn.
  it("a marked query parameter is found whatever its value (the ledger's group, B24)", () => {
    expect(
      unimplementedIn("GET /wallet/ledger", new URLSearchParams({ group: "BIDS" }), undefined),
    ).toEqual(["GET /wallet/ledger?group", "B24"]);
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
