// The public area's queries, one sample row each (F22b): test-kit.ts makes the abort and path tests from them.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../client";
import { MOCK_BASE_URL } from "../constants";
import { FIXTURE_IDS } from "../mocks/areas/sample";
import { setupMockServer } from "../mocks/node";
import { toProblem } from "../problem";
import * as publicReads from "./public";
import { describeQueries } from "./test-kit";

describeQueries("public", publicReads, {
  dailyRootQuery: (api) => publicReads.dailyRootQuery(api, "2026-11-17"),
});

describe("readLogCsv (F103: the desktop Download CSV)", () => {
  const mock = setupMockServer();
  beforeAll(() => mock.listen());
  afterEach(() => mock.reset());
  afterAll(() => mock.close());
  const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });

  it("an ended drop's log as text, the header first; never a token", async () => {
    const csv = await publicReads.readLogCsv(api, FIXTURE_IDS.lost);
    expect(csv.split("\r\n")[0]).toBe("seq,handle,bid_number,accepted_at,prev_hash,hash");
    const reads = mock.log.filter((entry) => entry.op === "GET /public/drops/{dropId}/log.csv");
    expect(reads.map((entry) => entry.authenticated)).toEqual([false]);
  });

  it("a drop still running: 409 INVALID_STATE, as the app's error", async () => {
    const error = await publicReads.readLogCsv(api, FIXTURE_IDS.galaxy).catch((e: unknown) => e);
    expect(toProblem(error).code).toBe("INVALID_STATE");
  });
});
