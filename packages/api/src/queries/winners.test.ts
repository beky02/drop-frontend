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

  it("q trimmed, without control characters, cut at 60 code points; none when empty; no token", async () => {
    for (const q of ["  LG\tTV ", ""]) {
      const options = winners.winnersPagesQuery(api, q);
      await options.queryFn!({
        pageParam: undefined,
        signal: new AbortController().signal,
      } as never);
    }
    const reads = mock.log.filter((entry) => entry.op === "GET /winners");
    expect(reads.map((entry) => [entry.query.q, entry.authenticated])).toEqual([
      ["LG TV", false],
      [undefined, false],
    ]);
    expect(winners.winnersPagesQuery(api, " Galaxy ").queryKey).toEqual([
      "winnersPages",
      "Galaxy",
      false,
    ]);
  });

  it("winnersSearchText: 60 characters as the contract counts them (an emoji is never cut in half; review C3)", () => {
    const emoji = "📺";
    const text = winners.winnersSearchText(`${"a".repeat(59)}${emoji}b`);
    expect(Array.from(text)).toHaveLength(60);
    expect(text.endsWith(emoji)).toBe(true);
    expect(() => encodeURIComponent(text)).not.toThrow();
    expect(winners.winnersSearchText("\u0007 Galaxy\n")).toBe("Galaxy");
  });

  it("isPhoneLikeSearch: a phone's characters with a + or 6 digits; a code or a name is not (review SEC1, C4)", () => {
    for (const q of [
      "+251911223344",
      "0911223344",
      "0911 22 33 44",
      "911-223-344",
      "+2519",
      "123456",
    ]) {
      expect([q, winners.isPhoneLikeSearch(q)]).toEqual([q, true]);
    }
    for (const q of ["23456", "DR-23456", "dr-0006j", 'LG 55" TV', "A17", "2024", "iPhone 15"]) {
      expect([q, winners.isPhoneLikeSearch(q)]).toEqual([q, false]);
    }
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
