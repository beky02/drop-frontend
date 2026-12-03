import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "./client";
import { isImplemented, taskOf, unimplementedIn } from "./implemented";
import { NOT_IMPLEMENTED } from "./implemented.gen";
import { ApiError } from "./problem";

// F23 AC 2: in live mode the client refuses, before fetch, what the real server hasn't built (the contract's marks);
// in mock mode the same requests are sent.

// 0.13.12 (B24) left no marked query parameter in the contract, so the gate's query case reads one synthetic mark
// added to the real table (F37; the changelog: "needs a synthetic fixture, or goes"). 0.13.29 (B22e) served the last
// marked field of a `$ref`'d body, so the refField case reads a synthetic one too (F47); 0.13.30 (B23c) served the
// last marked field of an inline body, so the body case does as well (F50). Every other mark is the contract's own.
vi.mock("./implemented.gen", async (importOriginal) => {
  const real = await importOriginal<typeof import("./implemented.gen")>();
  return {
    ...real,
    NOT_IMPLEMENTED: {
      ...real.NOT_IMPLEMENTED,
      // 0.13.32 (B25) served the postpone, the last marked operation and WS property (F54): both cases synthetic too.
      operations: {
        ...real.NOT_IMPLEMENTED.operations,
        "POST /admin/drops/{dropId}/postpone": "SYNTHETIC",
      },
      wsProperties: { ...real.NOT_IMPLEMENTED.wsProperties, "ws:postponed.startAt": "SYNTHETIC" },
      parameters: { ...real.NOT_IMPLEMENTED.parameters, "GET /wallet/ledger?group": "SYNTHETIC" },
      properties: {
        ...real.NOT_IMPLEMENTED.properties,
        "PreferencesPatch.homeChecklistHidden": "SYNTHETIC",
        "PATCH /admin/claims/{dropId} body.publicPhotoUrl": "SYNTHETIC",
      },
    },
  };
});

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

/** One marked thing of each kind the gate reads, each as a real request (the query's mark is the synthetic one). */
const MARKED = {
  // A marked operation: the synthetic mark above (0.13.32 built B25's postpone, 0.13.30 B23c's photo consent,
  // 0.13.24 `GET /me/drops`, and 0.13.10 `GET /winners`, which this used to be).
  operation: (api: ReturnType<typeof clientFor>["api"]) =>
    api.POST("/admin/drops/{dropId}/postpone", {
      params: { path: { dropId: DROP }, header: { "Idempotency-Key": crypto.randomUUID() } },
      body: { startAt: "2026-12-01T15:00:00Z", reason: "The courier is late" },
    }),
  // A marked field of an inline body: the synthetic mark above (0.13.30 built B23c's public delivery photo, and 0.13.18
  // B20b's entry-fee tick, which this used to be).
  body: (api: ReturnType<typeof clientFor>["api"]) =>
    api.PATCH("/admin/claims/{dropId}", {
      params: { path: { dropId: DROP }, header: { "Idempotency-Key": crypto.randomUUID() } },
      body: { status: "DELIVERED", publicPhotoUrl: "https://cdn.drop.example/p.webp" },
    }),
  // A marked field of a `$ref`'d body schema (F22c C1): the synthetic mark above (0.13.29 built B22e's, the last).
  refField: (api: ReturnType<typeof clientFor>["api"]) =>
    api.PATCH("/me/preferences", {
      params: { header: { "Idempotency-Key": crypto.randomUUID() } },
      body: { homeChecklistHidden: true },
    }),
  // A marked query parameter: the synthetic mark above (0.13.12 built the ledger's `group`, the contract's last).
  query: (api: ReturnType<typeof clientFor>["api"]) =>
    api.GET("/wallet/ledger", { params: { query: { group: "BID" } } }),
} as const;

describe("the live-mode gate (F23 AC 2)", () => {
  it.each([
    ["operation", "POST /admin/drops/{dropId}/postpone", "SYNTHETIC"],
    ["body", "PATCH /admin/claims/{dropId} body.publicPhotoUrl", "SYNTHETIC"],
    ["refField", "PreferencesPatch.homeChecklistHidden", "SYNTHETIC"],
    ["query", "GET /wallet/ledger?group", "SYNTHETIC"],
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
  it("a marked query parameter is found whatever its value (the synthetic mark)", () => {
    expect(
      unimplementedIn("GET /wallet/ledger", new URLSearchParams({ group: "BIDS" }), undefined),
    ).toEqual(["GET /wallet/ledger?group", "SYNTHETIC"]);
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
    expect(isImplemented("operations", "POST /admin/drops/{dropId}/postpone")).toBe(false); // synthetic (0.13.32 built it)
    expect(isImplemented("operations", "PUT /awards/{dropId}/photo-consent")).toBe(true); // 0.13.30 (B23c)
    expect(isImplemented("operations", "GET /me/drops")).toBe(true); // 0.13.24 (B22b)
    expect(isImplemented("operations", "GET /winners")).toBe(true); // 0.13.10 (B23a)
    expect(isImplemented("operations", "GET /drops")).toBe(true);
    expect(isImplemented("wsMessages", "ws:lobby")).toBe(true); // 0.13.15 (B21a)
    expect(isImplemented("wsProperties", "ws:paused.pausedAt")).toBe(true); // 0.13.17 (B21b)
    expect(isImplemented("wsProperties", "ws:postponed.startAt")).toBe(false); // synthetic (0.13.32 built it)
    expect(isImplemented("wsMessages", "ws:postponed.startAt")).toBe(true);
  });
});
