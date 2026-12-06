// The polls area's queries (F81): the sample row for test-kit's abort and path tests, and the token-less read. The vote
// and its cache writes are the Home's (apps/miniapp features/home/vote/poll-writes.test.ts).
import { QueryClient } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../client";
import { MOCK_BASE_URL } from "../constants";
import { POLL_IDS } from "../mocks/areas/polls/fixtures";
import { setupMockServer } from "../mocks/node";
import * as polls from "./polls";
import { describeQueries } from "./test-kit";

describeQueries("polls", polls, {
  currentPollQuery: (api) => polls.currentPollQuery(api),
});

describe("currentPollQuery (B34a)", () => {
  const mock = setupMockServer();
  beforeAll(() => mock.listen());
  afterEach(() => mock.reset());
  afterAll(() => mock.close());
  // A session that has a token: the read must still go without it.
  const api = createApiClient({
    baseUrl: MOCK_BASE_URL,
    getToken: () => "mock-access-token-for-tests",
  });

  it("reads GET /polls/current without a token, kept 30 s, under a public key", async () => {
    const client = new QueryClient();
    const answer = await client.fetchQuery(polls.currentPollQuery(api));
    expect(answer.poll?.id).toBe(POLL_IDS.poll);
    expect(mock.log.map((entry) => [entry.op, entry.authenticated])).toEqual([
      ["GET /polls/current", false],
    ]);
    expect(polls.currentPollQuery(api).staleTime).toBe(30_000);
    expect(polls.currentPollQuery(api).queryKey).toEqual(["poll", "current", false]);
  });
});
