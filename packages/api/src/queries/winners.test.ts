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
      "all",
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
    const more = { items: [], nextCursor: "all-20" } as never;
    const last = { items: [], nextCursor: null } as never;
    expect(options.getNextPageParam(more, [more], undefined, [undefined])).toBe("all-20");
    expect(options.getNextPageParam(last, [last], undefined, [undefined])).toBeUndefined();
    await options.queryFn!({ pageParam: "all-20", signal: new AbortController().signal } as never);
    const read = mock.log.find((entry) => entry.op === "GET /winners")!;
    expect([read.query.q, read.query.cursor]).toEqual(["TV", "all-20"]);
  });

  it("F100b: a chip goes on every page (category=, or kind=kit), with its own key; All sends neither", async () => {
    const read = async (chip: winners.WinnersChip | null, pageParam?: string) => {
      const from = mock.log.length;
      await winners.winnersPagesQuery(api, "", chip).queryFn!({
        pageParam,
        signal: new AbortController().signal,
      } as never);
      const entry = mock.log.slice(from).find((logged) => logged.op === "GET /winners")!;
      return [entry.query.category, entry.query.kind, entry.query.cursor];
    };
    expect(await read("PHONE")).toEqual(["PHONE", undefined, undefined]);
    expect(await read("PHONE", "PHONE-20")).toEqual(["PHONE", undefined, "PHONE-20"]);
    expect(await read("kit")).toEqual([undefined, "kit", undefined]);
    expect(await read("kit", "kit-20")).toEqual([undefined, "kit", "kit-20"]);
    expect(await read(null)).toEqual([undefined, undefined, undefined]);
    // Each chip pages in its own query, so a cursor never travels to another chip (the contract's 422).
    const keys = (["PHONE", "TV", "kit", null] as const).map(
      (chip) => winners.winnersPagesQuery(api, "", chip).queryKey,
    );
    expect(keys).toEqual([
      ["winnersPages", "", false, "PHONE"],
      ["winnersPages", "", false, "TV"],
      ["winnersPages", "", false, "kit"],
      ["winnersPages", "", false, "all"],
    ]);
    expect(winners.winnersPagesQuery(api, "").queryKey).toEqual(keys[3]);
  });

  it("chipOf: a filters entry's chip, the Kits chip for kind kit, null for an entry with neither", () => {
    expect(winners.chipOf({ category: "TV", count: 3 })).toBe("TV");
    expect(winners.chipOf({ kind: "kit", count: 2 })).toBe("kit");
    expect(winners.chipOf({ count: 1 } as never)).toBeNull();
  });
});
