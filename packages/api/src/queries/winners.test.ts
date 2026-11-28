// The winners area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../client";
import { MOCK_BASE_URL } from "../constants";
import { setupMockServer } from "../mocks/node";
import * as winners from "./winners";
import { describeQueries } from "./test-kit";

describeQueries("winners", winners, {
  winnersQuery: (api) => winners.winnersQuery(api),
  winnersPagesQuery: (api) => winners.winnersPagesQuery(api, ""),
});

describe("winnersPagesQuery (F31a: G3's search and paging)", () => {
  const mock = setupMockServer();
  beforeAll(() => mock.listen());
  afterEach(() => mock.reset());
  afterAll(() => mock.close());
  const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });

  it("q trimmed and sent as typed (a phone-like one too: the server never matches a phone); none when empty; no token", async () => {
    for (const q of ["  +251911223344 ", ""]) {
      const options = winners.winnersPagesQuery(api, q);
      await options.queryFn!({
        pageParam: undefined,
        signal: new AbortController().signal,
      } as never);
    }
    const reads = mock.log.filter((entry) => entry.op === "GET /winners");
    expect(reads.map((entry) => [entry.query.q, entry.authenticated])).toEqual([
      ["+251911223344", false],
      [undefined, false],
    ]);
    expect(winners.winnersPagesQuery(api, " Galaxy ").queryKey).toEqual([
      "winnersPages",
      "Galaxy",
      false,
    ]);
  });

  it("the next page by nextCursor with the same q; null ends the list", async () => {
    const options = winners.winnersPagesQuery(api, "TV");
    const more = { items: [], nextCursor: "20" } as never;
    const last = { items: [], nextCursor: null } as never;
    expect(options.getNextPageParam(more, [more], undefined, [undefined])).toBe("20");
    expect(options.getNextPageParam(last, [last], undefined, [undefined])).toBeUndefined();
    await options.queryFn!({ pageParam: "20", signal: new AbortController().signal } as never);
    const read = mock.log.find((entry) => entry.op === "GET /winners")!;
    expect([read.query.q, read.query.cursor]).toEqual(["TV", "20"]);
  });
});
