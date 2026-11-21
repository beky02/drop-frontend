import { QueryClient } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "./client";
import { MOCK_BASE_URL } from "./constants";
import { setupMockServer } from "./mocks/node";
import { dropsQuery, meQuery, queryKeys, walletQuery } from "./queries";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

describe("query options", () => {
  it('meQuery reads GET /me under ["me"]', async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const options = meQuery(api);
    expect(options.queryKey).toEqual(["me"]);
    expect(queryKeys.me).toEqual(["me"]);
    const me = await new QueryClient().fetchQuery(options);
    expect(me).toMatchObject({ handle: "Selam_42", preferences: { locale: "am" } });
    expect(mock.log.map((entry) => entry.op)).toEqual(["GET /me"]);
  });

  it("dropsQuery reads one tab of GET /drops, keyed by the tab and whether a session sent it", async () => {
    const signedIn = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const anonymous = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null });
    expect(dropsQuery(signedIn, "upcoming", true).queryKey).toEqual(["drops", "upcoming", true]);
    expect(dropsQuery(anonymous, "upcoming", false).queryKey).toEqual(["drops", "upcoming", false]);
    expect(queryKeys.drops("results", false)).toEqual(["drops", "results", false]);
    // Every tab and session under one prefix: a join invalidates ["drops"].
    expect(queryKeys.drops("live", true).slice(0, 1)).toEqual(queryKeys.allDrops);

    const client = new QueryClient();
    const upcoming = await client.fetchQuery(dropsQuery(signedIn, "upcoming", true));
    expect(upcoming.items.map((drop) => [drop.product.name, drop.isRegistered])).toEqual([
      ['LG 55" TV', false],
    ]);
    const live = await client.fetchQuery(dropsQuery(anonymous, "live", false));
    expect(live.items.map((drop) => drop.product.name)).toEqual(["Galaxy A17"]);
    expect(live.items[0]).not.toHaveProperty("isRegistered");
    expect(mock.log.map((entry) => [entry.op, entry.query.status, entry.authenticated])).toEqual([
      ["GET /drops", "upcoming", true],
      ["GET /drops", "live", false],
    ]);
  });

  it("the lists stay fresh for 30 s (a quick app switch or Back doesn't refetch three tabs on 3G); the wallet doesn't", () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    expect(dropsQuery(api, "live", true).staleTime).toBe(30_000);
    expect(walletQuery(api).staleTime).toBeUndefined();
  });

  it('walletQuery reads GET /wallet under ["wallet"]', async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    expect(walletQuery(api).queryKey).toEqual(["wallet"]);
    expect(queryKeys.wallet).toEqual(["wallet"]);
    const wallet = await new QueryClient().fetchQuery(walletQuery(api));
    expect(wallet).toMatchObject({ balanceSantim: 8500, freeTokens: 2 });
  });
});
