import { describe, expect, it, vi } from "vitest";

// F23 AC 2, the enum-value case (review S1, Q3): 0.13.2 marks no value a user request sends, so a marks table with a
// query value and a body value stands in for a later one. The real table's shape (`<op>?<name>.<VALUE>`,
// `<prefix>.<field>.<VALUE>`) is what the gate reads.
vi.mock("./implemented.gen", () => ({
  NOT_IMPLEMENTED: {
    operations: {},
    responses: {},
    requestBodies: {},
    parameters: {},
    schemas: {},
    properties: {},
    values: {
      "GET /drops?status.paused": "B99",
      "PATCH /me/preferences body.locale.om": "B98",
      "PreferencesPatch.locale.om": "B98",
    },
    wsMessages: {},
    wsDefs: {},
    wsProperties: {},
    wsValues: {},
  },
  PENDING: [],
  REQUEST_BODY_SCHEMAS: { "PATCH /me/preferences": "PreferencesPatch" },
}));

const { createApiClient } = await import("./client");
const { ApiError } = await import("./problem");

function clientFor(gateUnimplemented: boolean) {
  const fetch = vi.fn(
    async () =>
      new Response('{"items":[]}', {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
  );
  return {
    api: createApiClient({
      baseUrl: "https://api.drop.test/v1",
      getToken: () => "t",
      fetch,
      gateUnimplemented,
    }),
    fetch,
  };
}

const sendQuery = (api: ReturnType<typeof clientFor>["api"], status: string) =>
  api.GET("/drops", { params: { query: { status: status as "live" } } });
const sendBody = (api: ReturnType<typeof clientFor>["api"], locale: string) =>
  api.PATCH("/me/preferences", {
    params: { header: { "Idempotency-Key": crypto.randomUUID() } },
    body: { locale: locale as "en" },
  });

describe("the gate's enum values (F23 AC 2)", () => {
  it("live: a marked query value and a marked body value are refused before fetch; other values go", async () => {
    const { api, fetch } = clientFor(true);
    for (const [send, key, task] of [
      [() => sendQuery(api, "paused"), "GET /drops?status.paused", "B99"],
      [() => sendBody(api, "om"), "PATCH /me/preferences body.locale.om", "B98"],
    ] as const) {
      const error = await send().then(
        () => null,
        (e: unknown) => e,
      );
      expect(error).toBeInstanceOf(ApiError);
      expect((error as InstanceType<typeof ApiError>).problem).toEqual({
        code: "NOT_AVAILABLE_YET",
        key,
        task,
      });
    }
    expect(fetch).not.toHaveBeenCalled();
    await sendQuery(api, "live");
    await sendBody(api, "en");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("mock: the marked values are sent", async () => {
    const { api, fetch } = clientFor(false);
    await sendQuery(api, "paused");
    await sendBody(api, "om");
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
