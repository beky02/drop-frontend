// The drops area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../client";
import type { Schemas } from "../index";
import { toProblem } from "../problem";
import { dropCode } from "../mocks/areas/drops/fixtures";
import { FIXTURE_IDS } from "../mocks/fixtures";
import { createMockApi } from "../mocks/index";
import { QueryClient, QueryObserver } from "@tanstack/react-query";
import * as bidsQueries from "./bids";
import * as drops from "./drops";
import { describeQueries } from "./test-kit";

describeQueries("drops", drops, {
  dropsQuery: (api) => drops.dropsQuery(api, "live"),
  recentResultsQuery: (api) => drops.recentResultsQuery(api),
  dropQuery: (api) => drops.dropQuery(api, FIXTURE_IDS.lgTv),
  resultQuery: (api) => drops.resultQuery(api, FIXTURE_IDS.lost, true),
  dropByCodeQuery: (api) => drops.dropByCodeQuery(api, dropCode(FIXTURE_IDS.galaxy)),
});

describe("normalizeDropCode (F25)", () => {
  // 0.13.7: the server reads a code "with or without DR- (DR7K2Q9 too)".
  it.each(["DR-7K2Q9", "dr-7k2q9", "7K2Q9", " 7k2q9 ", "DR7K2Q9", "dr7k2q9"])(
    "%j is DR-7K2Q9",
    (raw) => {
      expect(drops.normalizeDropCode(raw)).toBe("DR-7K2Q9");
    },
  );
  it.each([
    ["DR-7K2QO", "DR-7K2Q0"],
    ["dr-7k2qi", "DR-7K2Q1"],
    ["7K2QL", "DR-7K2Q1"],
    ["DRABC", "DR-DRABC"], // five characters: a body that starts with D and R, not a prefix
  ])("Crockford's look-alikes are read as such (contract): %j is %j", (raw, code) => {
    expect(drops.normalizeDropCode(raw)).toBe(code);
  });
  it.each(["", "DR-", "DR-7K2Q", "DR-7K2Q9X", "DR-7K2QU", "XX-7K2Q9", "DR 7K2Q9"])(
    "%j is no code",
    (raw) => {
      expect(drops.normalizeDropCode(raw)).toBeNull();
    },
  );
});

describe("dropByCodeQuery (F25)", () => {
  const answering = (status: number, body: unknown) => {
    const seen: { path: string; authorization: string | null }[] = [];
    const fetch = vi.fn(async (request: Request) => {
      seen.push({
        path: new URL(request.url).pathname,
        authorization: request.headers.get("Authorization"),
      });
      return Response.json(body, {
        status,
        headers: { "Content-Type": status < 400 ? "application/json" : "application/problem+json" },
      });
    });
    const api = createApiClient({
      baseUrl: "https://api.drop.test/v1",
      getToken: () => "t",
      fetch,
    });
    return { api, seen };
  };
  const run = (options: ReturnType<typeof drops.dropByCodeQuery>) =>
    options.queryFn!({ signal: new AbortController().signal } as never);

  it("asks without a token, by the normalised code, and never goes stale", async () => {
    const { api, seen } = answering(200, { id: FIXTURE_IDS.galaxy });
    const options = drops.dropByCodeQuery(api, "DR-7K2Q9");
    expect(options.staleTime).toBe(Infinity);
    expect(await run(options)).toEqual({ id: FIXTURE_IDS.galaxy });
    expect(seen).toEqual([{ path: "/v1/drops/by-code/DR-7K2Q9", authorization: null }]);
  });

  it("normalises what it's given before the path; text that isn't a code is null and sends nothing (paths are logged)", async () => {
    const typed = answering(200, { id: FIXTURE_IDS.galaxy });
    expect(await run(drops.dropByCodeQuery(typed.api, " dr7k2q9 "))).toEqual({
      id: FIXTURE_IDS.galaxy,
    });
    expect(typed.seen).toEqual([{ path: "/v1/drops/by-code/DR-7K2Q9", authorization: null }]);
    const phone = answering(200, { id: FIXTURE_IDS.galaxy });
    expect(await run(drops.dropByCodeQuery(phone.api, "0911234567"))).toBeNull();
    expect(phone.seen).toEqual([]);
  });

  it("no drop with that code (404 NOT_FOUND) is null; any other refusal stays an error", async () => {
    const notFound = answering(404, {
      type: "about:blank",
      title: "NOT_FOUND",
      status: 404,
      code: "NOT_FOUND",
    });
    expect(await run(drops.dropByCodeQuery(notFound.api, "DR-ZZZZZ"))).toBeNull();
    const busy = answering(503, {
      type: "about:blank",
      title: "INTERNAL",
      status: 503,
      code: "INTERNAL",
    });
    const refused = await Promise.resolve(run(drops.dropByCodeQuery(busy.api, "DR-ZZZZZ"))).then(
      () => null,
      (error: unknown) => error,
    );
    // The busy answer itself, not some other failure (a 5xx reads as UNKNOWN: problem.ts).
    expect(toProblem(refused)).toMatchObject({ status: 503, code: "UNKNOWN" });
  });
});

describe("dropsQuery reads every page (F25b; contract: pages of 20, the cursor with the same status)", () => {
  /** A typed summary (the mock's Galaxy, a `DropDetail` and so a `DropSummary`) with its id replaced (review C3). */
  const SAMPLE = createMockApi().db.drops[FIXTURE_IDS.galaxy]!;
  /** A fake server: one answer per cursor (`""` the first page), and every request it got with its Authorization. */
  const pages = (answers: Record<string, { ids: string[]; next: string | null }>) => {
    const seen: string[] = [];
    const authorization: (string | null)[] = [];
    const fetch = vi.fn(async (request: Request) => {
      const url = new URL(request.url);
      seen.push(url.search);
      authorization.push(request.headers.get("Authorization"));
      const page = answers[url.searchParams.get("cursor") ?? ""]!;
      return Response.json({
        items: page.ids.map((id) => ({ ...SAMPLE, id })),
        nextCursor: page.next,
      });
    });
    const api = createApiClient({
      baseUrl: "https://api.drop.test/v1",
      getToken: () => "t",
      fetch,
    });
    return { api, seen, authorization };
  };
  const run = (options: ReturnType<typeof drops.dropsQuery>) =>
    options.queryFn!({ signal: new AbortController().signal } as never);

  it("follows nextCursor with the same status to the last page; a drop seen twice is kept once", async () => {
    const { api, seen } = pages({
      "": { ids: ["a", "b"], next: "c1" },
      c1: { ids: ["b", "c"], next: "c2" },
      c2: { ids: ["d"], next: null },
    });
    const answer = await run(drops.dropsQuery(api, "upcoming"));
    expect(answer.items.map((item) => item.id)).toEqual(["a", "b", "c", "d"]);
    expect(answer.nextCursor).toBeNull();
    expect(seen).toEqual([
      "?status=upcoming",
      "?status=upcoming&cursor=c1",
      "?status=upcoming&cursor=c2",
    ]);
  });

  it("stops at a cursor it has already followed, and after 10 pages: a server can't loop it, and a cut list says so", async () => {
    const looping = pages({ "": { ids: ["a"], next: "x" }, x: { ids: ["b"], next: "x" } });
    const looped = await run(drops.dropsQuery(looping.api, "live"));
    expect(looped.items).toHaveLength(2);
    expect(looped.nextCursor).toBe("x"); // cut, not whole: the cursor it didn't follow again (review C1)
    expect(looping.seen).toHaveLength(2);
    const endless: Record<string, { ids: string[]; next: string | null }> = {};
    for (let i = 0; i < 30; i += 1)
      endless[i === 0 ? "" : `p${i}`] = { ids: [`d${i}`], next: `p${i + 1}` };
    const long = pages(endless);
    const capped = await run(drops.dropsQuery(long.api, "results"));
    expect(capped.items).toHaveLength(10);
    expect(capped.nextCursor).toBe("p10"); // the page it didn't read
    expect(long.seen).toHaveLength(10);
  });

  it("no page carries the token, whatever the session: the public key never holds a user's answer (F02e, review SEC1; F64)", async () => {
    const { api, seen, authorization } = pages({
      "": { ids: ["a"], next: "c1" },
      c1: { ids: ["b"], next: null },
    });
    await run(drops.dropsQuery(api, "upcoming"));
    expect(seen).toHaveLength(2);
    expect(authorization).toEqual([null, null]);
  });
});

describe("recentResultsQuery: the results tab's first page alone (F101)", () => {
  // A results-tab item: `DropSummary`'s own keys (review C3), what `GET /drops` serves.
  const detail = createMockApi().db.drops[FIXTURE_IDS.galaxy]!;
  const SAMPLE: Schemas["DropSummary"] = {
    id: detail.id,
    code: detail.code,
    status: "AWARDED",
    startAt: detail.startAt,
    postponedFromStartAt: null,
    registrationOpensAt: detail.registrationOpensAt,
    joinOpen: false,
    deadlineAt: detail.deadlineAt ?? null,
    product: {
      name: detail.product.name,
      image: detail.product.image,
      category: detail.product.category,
      kind: detail.product.kind,
      items: [],
      referencePriceSantim: detail.product.referencePriceSantim,
    },
    entryFeeSantim: detail.entryFeeSantim,
    registeredCount: detail.registeredCount,
    maxSpendSantim: detail.maxSpendSantim,
    winnerHandle: "Selam_42",
  };

  it("one request, `status=results` and no cursor, without the token; the next page is never read", async () => {
    const seen: string[] = [];
    const authorization: (string | null)[] = [];
    const fetch = vi.fn(async (request: Request) => {
      const url = new URL(request.url);
      seen.push(url.search);
      authorization.push(request.headers.get("Authorization"));
      return Response.json({
        items: ["a", "b"].map((id) => ({ ...SAMPLE, id })),
        nextCursor: "results:20",
      });
    });
    const api = createApiClient({
      baseUrl: "https://api.drop.test/v1",
      getToken: () => "t",
      fetch,
    });
    const options = drops.recentResultsQuery(api);
    const page = await options.queryFn!({ signal: new AbortController().signal } as never);
    expect(page.items.map((item) => item.id)).toEqual(["a", "b"]);
    expect(page.nextCursor).toBe("results:20");
    expect(seen).toEqual(["?status=results"]);
    expect(authorization).toEqual([null]);
    expect(options.queryKey).toEqual(["drops", "recent", false]);
  });
});

describe("F75 D6, R8: an ended drop is read once per session (10,000 players)", () => {
  const api = createApiClient({ baseUrl: "https://api.test/v1", getToken: () => null });
  const result = (status: string, won: boolean | null) =>
    ({ status, mine: won === null ? null : { won } }) as never;
  const lifetime = (data: unknown) => drops.resultStaleTime({ state: { data: data as never } });

  it("a result is fresh for good, but the winner's own AWARDED one (the claim moves it) and a not-yet-over one", () => {
    expect(lifetime(result("AWARDED", false))).toBe(Infinity);
    expect(lifetime(result("AWARDED", null))).toBe(Infinity);
    for (const status of ["NO_WINNER", "FULFILLED", "FORFEITED", "CANCELLED", "POSTPONED"]) {
      expect(lifetime(result(status, true)), status).toBe(Infinity);
    }
    expect(lifetime(result("AWARDED", true))).toBe(drops.RESULT_STALE_MS);
    expect(lifetime(null)).toBe(drops.RESULT_STALE_MS); // not over yet: the result screen asks again
    expect(drops.resultQuery(api, FIXTURE_IDS.lost, true).staleTime).toBe(drops.resultStaleTime);
  });

  it("final data is kept for an hour after its last screen (TanStack's default: 5 min): a code, a result (R8)", () => {
    expect(drops.FINAL_GC_MS).toBe(60 * 60_000);
    expect(drops.dropByCodeQuery(api, "DR-7K2Q9").gcTime).toBe(drops.FINAL_GC_MS);
    expect(drops.resultQuery(api, FIXTURE_IDS.lost, true).gcTime).toBe(drops.FINAL_GC_MS);
  });
});

describe("F75 R8: an ended drop reopened in the same session reads nothing, even after 10 min", () => {
  it("the result screen's reads (by-code, the drop, the result, the latest bids), their screens closed for 10 min, then open again", async () => {
    vi.useFakeTimers();
    try {
      const mock = createMockApi();
      const api = createApiClient({
        baseUrl: "https://api.drop.test/v1",
        getToken: () => "t",
        fetch: mock.fetch,
      });
      const client = new QueryClient();
      const options = [
        drops.dropByCodeQuery(api, dropCode(FIXTURE_IDS.lost)),
        // The drop's read as the result screen holds it (review S6).
        { ...drops.dropQuery(api, FIXTURE_IDS.lost), gcTime: drops.FINAL_GC_MS },
        drops.resultQuery(api, FIXTURE_IDS.lost, true),
        bidsQueries.latestBidsQuery(api, FIXTURE_IDS.lost),
      ] as const;
      const open = () =>
        options.map((option) => {
          const observer = new QueryObserver(client, option as never);
          return observer.subscribe(() => {});
        });
      const close = open();
      await vi.advanceTimersByTimeAsync(100);
      const first = mock.log.length;
      expect(first).toBe(4);
      for (const unsubscribe of close) unsubscribe();
      await vi.advanceTimersByTimeAsync(10 * 60_000); // past TanStack's own 5 min
      const again = open();
      await vi.advanceTimersByTimeAsync(100);
      expect(mock.log.length).toBe(first);
      for (const unsubscribe of again) unsubscribe();
    } finally {
      vi.useRealTimers();
    }
  });
});
