// The vote's write and its cache writes (F81): the key and option sent, the 201 over the poll and into /me (no re-read,
// /me keeps its age and marks), and a 410's {poll: null} only over that poll.
import { createApiClient, newIdempotencyKey, queryKeys, MOCK_BASE_URL } from "@drop/api";
import { POLL_IDS } from "@drop/api/mocks";
import { setupMockServer } from "@drop/api/mocks/node";
import { QueryClient } from "@tanstack/react-query";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { closePollInCache, postPollVote, writePollVote } from "./poll-writes";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());
const api = createApiClient({
  baseUrl: MOCK_BASE_URL,
  getToken: () => "mock-access-token-for-tests",
});

const poll = (id: string, totalVotes: number) => ({
  id,
  title: "t",
  endsAt: "2026-12-09T12:00:00.000Z",
  totalVotes,
  options: [],
});

describe("postPollVote (B34b)", () => {
  it("sends the key it is given and the option, and returns the 201", async () => {
    const key = newIdempotencyKey();
    const answer = await postPollVote(api, {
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

describe("writePollVote: the 201 written into the caches, nothing read again", () => {
  const choice = { pollId: "p1", optionId: "o1" };
  const meBefore = { handle: "Selam_42", openPollChoice: null, limits: { todaySpentSantim: 1 } };

  it("the poll over the current poll, the choice into Me; Me keeps its age", async () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.currentPoll, { poll: poll("p1", 10) });
    client.setQueryData(queryKeys.me, meBefore, { updatedAt: 1_000 });
    await writePollVote(client, { poll: poll("p1", 11), choice } as never);
    expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll: poll("p1", 11) });
    expect(client.getQueryData(queryKeys.me)).toEqual({ ...meBefore, openPollChoice: choice });
    expect(client.getQueryState(queryKeys.me)?.dataUpdatedAt).toBe(1_000);
  });

  it("a 201 for one poll never goes over another the cache shows now, or over none (review Q3)", async () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.currentPoll, { poll: poll("p2", 3) });
    await writePollVote(client, { poll: poll("p1", 11), choice } as never);
    expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll: poll("p2", 3) });
    client.setQueryData(queryKeys.currentPoll, { poll: null });
    await writePollVote(client, { poll: poll("p1", 11), choice } as never);
    expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll: null });
  });

  it("a read of the poll in flight is cancelled: its copy without the vote never lands over the 201 (review Q3)", async () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.currentPoll, { poll: poll("p1", 10) });
    let release!: () => void;
    const stale = client.fetchQuery({
      queryKey: queryKeys.currentPoll,
      staleTime: 0,
      queryFn: () =>
        new Promise<unknown>((resolve) => {
          release = () => resolve({ poll: poll("p1", 10) });
        }),
    });
    await writePollVote(client, { poll: poll("p1", 11), choice } as never);
    release();
    await stale.catch(() => undefined);
    expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll: poll("p1", 11) });
  });

  it("keeps another write's stale mark on Me for its next reader; no Me yet stays none", async () => {
    const client = new QueryClient();
    await writePollVote(client, { poll: poll("p1", 11), choice } as never);
    expect(client.getQueryData(queryKeys.me)).toBeUndefined();
    client.setQueryData(queryKeys.me, meBefore);
    await client.invalidateQueries({ queryKey: queryKeys.me, refetchType: "none" });
    await writePollVote(client, { poll: poll("p1", 12), choice } as never);
    expect(client.getQueryState(queryKeys.me)?.isInvalidated).toBe(true);
  });
});

describe("closePollInCache (410): that poll's section goes at once", () => {
  it("writes {poll: null} while the cache shows that poll, and leaves another poll alone", () => {
    const client = new QueryClient();
    client.setQueryData(queryKeys.currentPoll, { poll: poll("p2", 3) });
    closePollInCache(client, "p1");
    expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll: poll("p2", 3) });
    closePollInCache(client, "p2");
    expect(client.getQueryData(queryKeys.currentPoll)).toEqual({ poll: null });
  });
});
