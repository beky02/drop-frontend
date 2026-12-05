// The bids area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../client";
import { MOCK_BASE_URL } from "../constants";
import { FIXTURE_IDS } from "../mocks/fixtures";
import { setupMockServer } from "../mocks/node";
import * as bids from "./bids";
import { FINAL_GC_MS } from "./drops";
import { describeQueries } from "./test-kit";

describeQueries("bids", bids, {
  bidPagesQuery: (api) => bids.bidPagesQuery(api, FIXTURE_IDS.lost, false),
  latestBidsQuery: (api) => bids.latestBidsQuery(api, FIXTURE_IDS.lost),
});

describe("latestBidsQuery (F29a: How it was won)", () => {
  const mock = setupMockServer();
  beforeAll(() => mock.listen());
  afterEach(() => mock.reset());
  afterAll(() => mock.close());

  it("F75 R8: final data: an ended drop's last bids and its log are read once and kept an hour; a running drop's log lives 10 s", () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null });
    const latest = bids.latestBidsQuery(api, FIXTURE_IDS.lost);
    expect([latest.staleTime, latest.gcTime]).toEqual([Infinity, FINAL_GC_MS]);
    const ended = bids.bidPagesQuery(api, FIXTURE_IDS.lost, true, true);
    expect([ended.staleTime, ended.gcTime]).toEqual([Infinity, FINAL_GC_MS]);
    const running = bids.bidPagesQuery(api, FIXTURE_IDS.lost, true);
    expect([running.staleTime, running.gcTime]).toEqual([bids.BID_LOG_STALE_MS, undefined]);
  });

  it("the drop's newest three bids, newest first (`order=desc&limit=3`), without a token", async () => {
    const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
    const options = bids.latestBidsQuery(api, FIXTURE_IDS.lost);
    const page = await options.queryFn!({ signal: new AbortController().signal } as never);
    const seqs = page.items.map((bid) => bid.seq);
    expect(seqs).toHaveLength(3);
    expect(seqs).toEqual([...seqs].sort((a, b) => b - a));
    const read = mock.log.find((entry) => entry.op === "GET /drops/{dropId}/bids")!;
    expect([read.query.order, read.query.limit, read.authenticated]).toEqual(["desc", "3", false]);
  });
});
