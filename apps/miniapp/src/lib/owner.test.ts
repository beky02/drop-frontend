// F04d: whose money record it is (`Me.userId`), never the next identity's.
import { MOCK_BASE_URL, createApiClient, queryKeys } from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { actingAs } from "./acting-as";
import { deadlineIn } from "./answer-by";
import { knownOwner, ownerOf } from "./owner";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

function world(getToken: () => Promise<string> = async () => "t") {
  let identity = 0;
  return {
    api: createApiClient({ baseUrl: MOCK_BASE_URL, getToken }),
    client: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    as: actingAs({ getSnapshot: () => ({ identity }) }, 0),
    handOver: () => (identity = 1),
  };
}
const meReads = () => mock.log.filter((entry) => entry.op === "GET /me").length;
const never = () => new Promise<string>(() => {});
const soon = () => deadlineIn(1000);

describe("the tap's owner (F04d D1, D5)", () => {
  it("is /me's userId, read once", async () => {
    const { api, client, as } = world();
    expect(knownOwner(client, api, as)).toBeNull();
    expect(await ownerOf(client, api, as, soon())).toBe(FIXTURE_IDS.user);
    expect(await ownerOf(client, api, as, soon())).toBe(FIXTURE_IDS.user);
    expect(knownOwner(client, api, as)).toBe(FIXTURE_IDS.user);
    expect(meReads()).toBe(1);
  });

  it("after a hand-over the cache is someone else's: no owner, and nothing is read", async () => {
    const { api, client, as, handOver } = world();
    client.setQueryData(queryKeys.me, { userId: "the next one" });
    handOver();
    expect(knownOwner(client, api, as)).toBeNull();
    await expect(ownerOf(client, api, as, soon())).rejects.toMatchObject({
      problem: { code: "UNKNOWN" },
    });
    expect(meReads()).toBe(0);
  });

  it("an answer that lands after a hand-over is not this tap's", async () => {
    let give!: (token: string) => void;
    const token = new Promise<string>((resolve) => (give = resolve));
    const { api, client, as, handOver } = world(() => token);
    const owner = ownerOf(client, api, as, soon());
    handOver();
    give("t-next");
    await expect(owner).rejects.toMatchObject({ problem: { code: "UNKNOWN" } });
  });

  it("an answer without a userId is no owner", async () => {
    const { api, client, as } = world();
    client.setQueryData(queryKeys.me, { userId: "" });
    expect(knownOwner(client, api, as)).toBeNull();
    await expect(ownerOf(client, api, as, soon())).rejects.toMatchObject({
      problem: { code: "UNKNOWN" },
    });
  });

  it("a /me that never answers ends by the deadline and doesn't hold the next tap", async () => {
    const { api, client, as } = world(never);
    await expect(ownerOf(client, api, as, deadlineIn(40))).rejects.toMatchObject({
      problem: { code: "NETWORK" },
    });
    expect(client.isFetching()).toBe(0);
  });

  it("its deadline doesn't cancel the next identity's read", async () => {
    const { api, client, as, handOver } = world(never);
    const owner = ownerOf(client, api, as, deadlineIn(40));
    handOver();
    await expect(owner).rejects.toBeDefined();
    expect(client.isFetching()).toBe(1);
  });

  it("the timeout itself ends a hung read, whatever the phone's clock says then (review Q1)", async () => {
    const { api, client, as } = world(never);
    const now = Date.now();
    // The timer fires with the clock a step behind it.
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    try {
      await expect(ownerOf(client, api, as, deadlineIn(40))).rejects.toMatchObject({
        problem: { code: "NETWORK" },
      });
      expect(client.isFetching()).toBe(0);
    } finally {
      clock.mockRestore();
    }
  });

  it("one tap's deadline doesn't end another's wait (review Q2)", async () => {
    let give!: (token: string) => void;
    const token = new Promise<string>((resolve) => (give = resolve));
    const { api, client, as } = world(() => token);
    const first = ownerOf(client, api, as, deadlineIn(40));
    const second = ownerOf(client, api, as, deadlineIn(2000));
    await expect(first).rejects.toMatchObject({ problem: { code: "NETWORK" } });
    give("t");
    expect(await second).toBe(FIXTURE_IDS.user);
  });
});
