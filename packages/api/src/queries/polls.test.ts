// The polls area's queries (F81): the sample row for test-kit's abort and path tests, the token-less read, and the
// vote's writers — its 201 over the caches (no re-read), and a 410's `{poll: null}`.
import { QueryClient } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../client";
import { MOCK_BASE_URL } from "../constants";
import { newIdempotencyKey } from "../idempotency";
import { POLL_IDS } from "../mocks/areas/polls/fixtures";
import { setupMockServer } from "../mocks/node";
import { queryKeys } from "./keys";
import * as polls from "./polls";
import { describeQueries } from "./test-kit";

describeQueries("polls", polls, {
  currentPollQuery: (api) => polls.currentPollQuery(api),
});

const poll = (id: string, totalVotes: number) => ({
  id,
  title: "t",
  endsAt: "2026-12-09T12:00:00.000Z",
  totalVotes,
  options: [],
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

  it("postPollVote sends the key it is given and the option, and returns the 201", async () => {
    const key = newIdempotencyKey();
    const answer = await polls.postPollVote(api, {
      key,
      pollId: POLL_IDS.poll,
      optionId: POLL_IDS.bajaj,
    });
    expect(answer.choice).toEqual({ pollId: POLL_IDS.poll, optionId: POLL_IDS.bajaj });
    expect(mock.log.map((entry) => [entry.op, entry.idempotencyKey, entry.body])).toEqual([
      ["POST /polls/{pollId}/votes", key, { optionId: POLL_IDS.bajaj }],
    ]);
  });
});

describe("writePollVote (B34b): the 201 written into the caches, nothing read again", () => {
  const choice = { pollId: "p1", optionId: "o1" };
  const meBefore = { handle: "Selam_42", openPollChoice: null, limits: { todaySpentSantim: 1 } };

  it("the poll over the current poll, the choice into Me; Me keeps its age", async () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.currentPoll, { poll: poll("p1", 10) });
    client.setQueryData(queryKeys.me, meBefore, { updatedAt: 1_000 });
    await polls.writePollVote(client, { poll: poll("p1", 11), choice } as never);
    expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll: poll("p1", 11) });
    expect(client.getQueryData(queryKeys.me)).toEqual({ ...meBefore, openPollChoice: choice });
    expect(client.getQueryState(queryKeys.me)?.dataUpdatedAt).toBe(1_000);
  });

  it("keeps another write's stale mark on Me for its next reader; no Me yet stays none", async () => {
    const client = new QueryClient();
    await polls.writePollVote(client, { poll: poll("p1", 11), choice } as never);
    expect(client.getQueryData(queryKeys.me)).toBeUndefined();
    client.setQueryData(queryKeys.me, meBefore);
    await client.invalidateQueries({ queryKey: queryKeys.me, refetchType: "none" });
    await polls.writePollVote(client, { poll: poll("p1", 12), choice } as never);
    expect(client.getQueryState(queryKeys.me)?.isInvalidated).toBe(true);
  });
});

describe("closePollInCache (410): that poll's section goes at once", () => {
  it("writes {poll: null} while the cache shows that poll, and leaves another poll alone", () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.currentPoll, { poll: poll("p2", 3) });
    polls.closePollInCache(client, "p1");
    expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll: poll("p2", 3) });
    polls.closePollInCache(client, "p2");
    expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll: null });
  });
});
