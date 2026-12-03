// The config area's query, one sample row (F25): test-kit.ts makes the abort and path tests from it.
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../client";
import * as config from "./config";
import { describeQueries } from "./test-kit";

describeQueries("config", config, {
  configQuery: (api) => config.configQuery(api),
});

describe("configQuery (F25)", () => {
  it("is fresh for 5 minutes (the owner, F57b) and never carries a token (public: the same answer for everyone)", async () => {
    const seen: (string | null)[] = [];
    const fetch = vi.fn(async (request: Request) => {
      seen.push(request.headers.get("Authorization"));
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    });
    const api = createApiClient({
      baseUrl: "https://api.drop.test/v1",
      getToken: () => "t",
      fetch,
    });
    const options = config.configQuery(api);
    expect(options.staleTime).toBe(5 * 60_000);
    await options.queryFn!({ signal: new AbortController().signal } as never);
    expect(seen).toEqual([null]);
  });
});
