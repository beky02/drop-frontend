// The polls area on the mock (0.13.43–0.13.44): the current poll (or null), and the vote — one per poll, its 201
// `{poll, choice}`, the stored 201 on a replay, and its refusals in the contract's order; `Me.openPollChoice`.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { idempotencyHeader, newIdempotencyKey } from "../../../idempotency";
import { MOCK_BASE_URL } from "../../index";
import { setupMockServer } from "../../node";
import { CONSENT_VERSION } from "../me/fixtures";
import { POLL_IDS } from "./fixtures";
import { withPercents } from "./store";

const NOW = new Date("2026-11-20T11:45:30.000Z");
const mock = setupMockServer({ now: () => NOW });
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({
  baseUrl: MOCK_BASE_URL,
  getToken: () => "mock-access-token-for-tests",
});

const current = async () => (await api.GET("/polls/current")).data!.poll;
const vote = (optionId: string, key = newIdempotencyKey(), pollId: string = POLL_IDS.poll) =>
  api.POST("/polls/{pollId}/votes", {
    params: { path: { pollId }, header: idempotencyHeader(key) },
    body: { optionId },
  });
const choiceOnMe = async () => (await api.GET("/me")).data!.openPollChoice;

describe("GET /polls/current (mock)", () => {
  it("the sample poll: three prizes, 2,318 votes, 42 / 31 / 27 %, ending in three days", async () => {
    const poll = await current();
    expect(poll?.options.map((o) => [o.label, o.percent])).toEqual([
      ["iPhone 17", 42],
      ["Bajaj three-wheeler", 31],
      ["Juice bar kit", 27],
    ]);
    expect(poll?.totalVotes).toBe(2318);
    expect(Date.parse(poll!.endsAt) - NOW.getTime()).toBe(3 * 24 * 3600_000);
  });

  it("null with no current poll, once closed, and from its endsAt", async () => {
    mock.db.closedPolls.push(POLL_IDS.poll);
    expect(await current()).toBeNull();
    mock.db.closedPolls.length = 0;
    mock.db.polls[POLL_IDS.poll]!.endsAt = NOW.toISOString();
    expect(await current()).toBeNull();
    mock.db.currentPollId = null;
    expect(await current()).toBeNull();
  });
});

describe("POST /polls/{pollId}/votes (mock)", () => {
  it("201 {poll, choice}: the vote counted, percents again from the largest remainder; Me.openPollChoice says so", async () => {
    expect(await choiceOnMe()).toBeNull();
    const { data, response } = await vote(POLL_IDS.juiceBar);
    expect(response.status).toBe(201);
    expect(data?.choice).toEqual({ pollId: POLL_IDS.poll, optionId: POLL_IDS.juiceBar });
    expect(data?.poll.totalVotes).toBe(2319);
    expect(data?.poll.options.map((o) => o.votes)).toEqual([974, 719, 626]);
    expect(data?.poll.options.reduce((sum, o) => sum + o.percent, 0)).toBe(100);
    expect(await current()).toEqual(data?.poll);
    expect(await choiceOnMe()).toEqual(data?.choice);
  });

  it("a retry with the key gets the stored 201, even after the end; another option with it is 422", async () => {
    const key = newIdempotencyKey();
    const first = await vote(POLL_IDS.iphone, key);
    mock.db.polls[POLL_IDS.poll]!.endsAt = NOW.toISOString();
    const again = await vote(POLL_IDS.iphone, key);
    expect(again.response.status).toBe(201);
    expect(again.data).toEqual(first.data);
    expect((await vote(POLL_IDS.bajaj, key)).response.status).toBe(422);
  });

  it("a second vote with another key is 409 ALREADY_VOTED, the first choice unchanged", async () => {
    await vote(POLL_IDS.iphone);
    const { error, response } = await vote(POLL_IDS.bajaj);
    expect([response.status, error?.code]).toEqual([409, "ALREADY_VOTED"]);
    expect(await choiceOnMe()).toEqual({ pollId: POLL_IDS.poll, optionId: POLL_IDS.iphone });
  });

  it("410 POLL_CLOSED once closed or past its end, even after a vote (not 409); Me's choice is null then", async () => {
    await vote(POLL_IDS.iphone);
    mock.db.closedPolls.push(POLL_IDS.poll);
    const { error, response } = await vote(POLL_IDS.bajaj);
    expect([response.status, error?.code]).toEqual([410, "POLL_CLOSED"]);
    expect(await choiceOnMe()).toBeNull();
  });

  it("404 for a poll players never saw; 422 for another poll's option, a bad body or the key on another poll", async () => {
    const unknown = "90110000-0000-4000-8000-0000000000ff";
    expect((await vote(POLL_IDS.iphone, newIdempotencyKey(), unknown)).response.status).toBe(404);
    expect((await vote(unknown)).response.status).toBe(422);
    const bad = await api.POST("/polls/{pollId}/votes", {
      params: { path: { pollId: POLL_IDS.poll }, header: idempotencyHeader(newIdempotencyKey()) },
      body: { optionId: POLL_IDS.iphone, extra: 1 } as never,
    });
    expect(bad.response.status).toBe(422);
    const key = newIdempotencyKey();
    await vote(POLL_IDS.iphone, key);
    mock.db.polls[unknown] = { ...mock.db.polls[POLL_IDS.poll]!, id: unknown };
    expect((await vote(POLL_IDS.iphone, key, unknown)).response.status).toBe(422);
  });

  it("404 for a known poll that isn't the current one, not closed and before its end: one players never saw (review C1)", async () => {
    mock.db.currentPollId = null; // GET shows no poll, yet the sample poll is neither closed nor over
    const { error, response } = await vote(POLL_IDS.iphone);
    expect([response.status, error?.code]).toEqual([404, "NOT_FOUND"]);
    expect(mock.db.pollVotes).toEqual({});
  });

  it("403 CONSENT_REQUIRED without the current rules, before the key's replay; nothing counted", async () => {
    mock.db.me.consentVersion = null;
    const { error, response } = await vote(POLL_IDS.iphone);
    expect([response.status, error?.code]).toEqual([403, "CONSENT_REQUIRED"]);
    mock.db.me.consentVersion = CONSENT_VERSION;
    expect((await current())?.totalVotes).toBe(2318);
  });

  it("withPercents: all 0 with no votes; ties to the larger count, then the earlier option", () => {
    const poll = (votes: number[]) =>
      withPercents({
        id: POLL_IDS.poll,
        title: "t",
        endsAt: NOW.toISOString(),
        totalVotes: 0,
        options: votes.map((v, i) => ({ id: String(i), label: String(i), votes: v, percent: 0 })),
      }).options.map((o) => o.percent);
    expect(poll([0, 0, 0])).toEqual([0, 0, 0]);
    expect(poll([1, 1, 1])).toEqual([34, 33, 33]);
    expect(poll([2, 1])).toEqual([67, 33]);
  });
});
