// F83 AC 2 (plan D7): a guest's offset from the token-less `GET /drops` and `GET /winners` answers' X-Server-Time
// (contract 0.13.41), never from `/config`'s, another read's, or an answer to a request that carried a token.
import {
  MOCK_BASE_URL,
  configQuery,
  createApiClient,
  dropQuery,
  dropsQuery,
  meQuery,
  winnersQuery,
} from "@drop/api";
import { FIXTURE_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { listOffsetNow, resetHomeOffset, takeListReading, watchListClock } from "./server-offset";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => {
  mock.reset();
  resetHomeOffset();
});
afterAll(() => mock.close());

const HOUR = 3_600_000;

/** A client whose answers say the server's clock runs `skewFor(path)` ahead of this device's. */
function skewed(skewFor: (path: string) => number, token: string | null = null) {
  const api = createApiClient({
    baseUrl: MOCK_BASE_URL,
    getToken: () => token,
    fetch: async (request) => {
      const answer = await globalThis.fetch(request);
      const headers = new Headers(answer.headers);
      headers.set("X-Server-Time", String(Date.now() + skewFor(new URL(request.url).pathname)));
      return new Response(answer.body, { status: answer.status, headers });
    },
  });
  watchListClock(api);
  return api;
}

describe("a guest's clock from the shared lists (F83 plan D7)", () => {
  it("the token-less lists' and winners' X-Server-Time set it; /config, a drop's detail and /me never do", async () => {
    // The lists say two hours ahead; every other answer a day ahead (it must never count).
    const api = skewed((path) => (/\/(drops|winners)$/.test(path) ? 2 * HOUR : 24 * HOUR), "t");
    const client = new QueryClient();
    await client.fetchQuery(configQuery(api));
    await client.fetchQuery(dropQuery(api, FIXTURE_IDS.lgTv));
    await client.fetchQuery(meQuery(api));
    expect(listOffsetNow()).toBeNull();
    await client.fetchQuery(dropsQuery(api, "upcoming"));
    expect(Math.abs(listOffsetNow()! - 2 * HOUR)).toBeLessThan(1_000);
    await client.fetchQuery(winnersQuery(api));
    expect(Math.abs(listOffsetNow()! - 2 * HOUR)).toBeLessThan(1_000);
  });

  it("a GET /drops that carried a token isn't a shared answer: no reading", async () => {
    const api = skewed(() => 2 * HOUR, "mock-access-token-for-tests");
    await api.GET("/drops", { params: { query: { status: "live" } } });
    expect(listOffsetNow()).toBeNull();
  });

  it("put on a client once, however often Home renders", async () => {
    const api = skewed(() => 2 * HOUR);
    watchListClock(api);
    watchListClock(api);
    await new QueryClient().fetchQuery(dropsQuery(api, "live"));
    expect(Math.abs(listOffsetNow()! - 2 * HOUR)).toBeLessThan(1_000);
  });

  it("the lowest round trip of the last 5 wins (TDD §6.3, the live socket's rule)", () => {
    const T = 1_000_000;
    const read = (sentAt: number, up: number, down: number, offset: number) =>
      takeListReading(sentAt, sentAt + up + down, sentAt + up + offset);
    read(T, 20, 280, 2 * HOUR); // rtt 300: 130 ms off
    expect(listOffsetNow()).toBe(2 * HOUR - 130);
    read(T + 2000, 60, 60, 2 * HOUR); // rtt 120: exact
    expect(listOffsetNow()).toBe(2 * HOUR);
    for (let i = 1; i <= 4; i += 1) read(T + 2000 + i * 2000, 20, 250, 2 * HOUR); // slower ones
    expect(listOffsetNow()).toBe(2 * HOUR); // the exact one is still among the last 5
    read(T + 12_000, 20, 250, 2 * HOUR);
    // The exact one has left the window of 5: the best of the rest (rtt 270, 115 ms off).
    expect(listOffsetNow()).toBe(2 * HOUR - 115);
  });

  it("a reading older than 2 minutes no longer counts: a phone clock corrected since takes over (review L1)", () => {
    const T = 5_000_000;
    takeListReading(T, T + 100, T + 50 + 2 * HOUR); // rtt 100: exact, two hours ahead
    expect(listOffsetNow()).toBe(2 * HOUR);
    // Three minutes later the phone's clock was corrected by a minute; a slower answer says so.
    const later = T + 3 * 60_000;
    takeListReading(later, later + 400, later + 200 + 2 * HOUR - 60_000);
    expect(listOffsetNow()).toBe(2 * HOUR - 60_000);
  });
});
