// The drops area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { describe, expect, it, vi } from "vitest";
import { createApiClient } from "../client";
import { toProblem } from "../problem";
import { dropCode } from "../mocks/areas/drops/fixtures";
import { FIXTURE_IDS } from "../mocks/fixtures";
import * as drops from "./drops";
import { describeQueries } from "./test-kit";

describeQueries("drops", drops, {
  dropsQuery: (api) => drops.dropsQuery(api, "live", true),
  dropQuery: (api) => drops.dropQuery(api, FIXTURE_IDS.lgTv, true),
  shareQuery: (api) => drops.shareQuery(api, FIXTURE_IDS.lgTv, "en"),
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
