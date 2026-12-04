// The config area's query, one sample row (F25): test-kit.ts makes the abort and path tests from it.
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../client";
import * as config from "./config";
import { describeQueries } from "./test-kit";

describeQueries("config", config, {
  configQuery: (api) => config.configQuery(api),
});

describe("configQuery (F25)", () => {
  it("is fresh for 30 minutes (F75b), read by a mount only without a copy or once marked, and never carries a token (public: the same answer for everyone)", async () => {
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
    expect(options.staleTime).toBe(30 * 60_000);
    expect(options.refetchOnWindowFocus).toBe(true);
    const mount = options.refetchOnMount as (query: unknown) => boolean;
    expect(mount({ state: { data: undefined, isInvalidated: false } })).toBe(true);
    expect(mount({ state: { data: {}, isInvalidated: false } })).toBe(false);
    expect(mount({ state: { data: {}, isInvalidated: true } })).toBe(true);
    await options.queryFn!({ signal: new AbortController().signal } as never);
    expect(seen).toEqual([null]);
  });
});
