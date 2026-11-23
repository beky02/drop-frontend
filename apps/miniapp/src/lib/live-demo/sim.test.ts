// The simulated drop (F06g) on fake timers: the shared mock's own bid handler answers the user, a recorder stands in
// for the fake live server's control API, and every pushed or replied message is checked against the contract.
import { MOCK_BASE_URL, createApiClient, idempotencyHeader, newIdempotencyKey } from "@drop/api";
import { FIXTURE_IDS, createMockApi, type MockApi } from "@drop/api/mocks";
import { newDeadline } from "@drop/core-ts";
import type { DropMessage } from "@drop/live";
import { createSchemaValidator } from "@drop/live/validate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SIM_PHASES, createSimulatedDrop, type SimulatedDrop } from "./sim";

const DROP = FIXTURE_IDS.galaxy;
const T0 = Date.UTC(2026, 10, 23, 18, 0, 0);
const checkServer = createSchemaValidator("ServerMessage");

type Operation = { do: string; messages?: DropMessage[]; dropId?: string };

let mock: MockApi;
let operations: Operation[];
let sim: SimulatedDrop;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0);
  mock = createMockApi();
  operations = [];
});
afterEach(() => {
  sim?.stop();
  vi.useRealTimers();
});

/** `random` always 0.5: a bot answers after 55 % of the reset (20 % + 0.5 × 70 %). */
function start(random: () => number = () => 0.5) {
  sim = createSimulatedDrop({
    mocks: mock,
    control: async (operation) => {
      operations.push(operation as Operation);
    },
    dropId: DROP,
    random,
  });
  return sim.start("fast");
}
const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const pushed = () => operations.filter((op) => op.do === "push").flatMap((op) => op.messages!);
const ofType = <T extends DropMessage["type"]>(type: T) =>
  pushed().filter((message): message is Extract<DropMessage, { type: T }> => message.type === type);
const lastReply = () => operations.filter((op) => op.do === "reply").at(-1)!.messages!;
const at = (s: number) => new Date(T0 + s * 1000).toISOString();

/** The user's tap, answered by the mock's own handler (its ladder, balance and feed). */
async function userBids() {
  const api = createApiClient({
    baseUrl: MOCK_BASE_URL,
    getToken: () => "mock-access-1",
    fetch: mock.fetch,
  });
  const mine = mock.db.myDrops[DROP]!;
  const { response } = await api.POST("/drops/{dropId}/bids", {
    params: { path: { dropId: DROP }, header: idempotencyHeader(newIdempotencyKey()) },
    body: { expectedBidNumber: mine.bidsUsed + 1, useFreeToken: false },
  });
  return response.status;
}

describe("the simulated drop (F06g)", () => {
  it("a fast drop starts live: the snapshot and you, the mock aligned", async () => {
    await start();
    expect(operations.map((op) => op.do)).toEqual(["reset", "reply"]);
    const [snapshot, you] = lastReply();
    expect(snapshot).toMatchObject({
      type: "snapshot",
      status: "LIVE",
      startedAt: at(0),
      deadlineAt: at(20),
      phaseIndex: 0,
      resetS: 20,
      nextPhaseAt: at(30),
      phases: SIM_PHASES.fast,
      leaderHandle: null,
      recentBids: [],
      isRegistered: true,
    });
    expect(you).toMatchObject({ type: "you", bidsUsed: 0, nextBidNumber: 1, nextFeeSantim: 200 });
    expect(lastReply().map(checkServer)).toEqual([null, null]);
    const drop = mock.db.drops[DROP]!;
    expect(drop.status).toBe("LIVE");
    expect(drop.phases).toEqual(SIM_PHASES.fast);
    expect(mock.db.myDrops[DROP]).toMatchObject({ bidsUsed: 0 });
    expect(mock.db.leaders[DROP]).toBeNull();
  });

  it("bots bid within the reset and push the deadline by the phase's reset", async () => {
    await start();
    await run(10_900);
    expect(ofType("bid")).toHaveLength(0);
    await run(200); // 11 s: 55 % of the 20 s reset
    const [first] = ofType("bid");
    expect(first!.bid.handle).not.toBe(mock.db.me.handle);
    expect(first!.deadlineAt).toBe(at(31)); // 11 s + 20 s
    expect(first).toMatchObject({ phaseIndex: 0, resetS: 20, bidCount: 1 }); // this drop's first bid
    expect(mock.db.leaders[DROP]).toBe(first!.bid.handle);
    await run(11_000);
    const [, second] = ofType("bid");
    expect(second!.seq).toBe(first!.seq + 1);
    expect(second!.bid.handle).not.toBe(first!.bid.handle); // a bot never outbids itself
    expect(
      pushed()
        .map(checkServer)
        .every((why) => why === null),
    ).toBe(true);
  });

  it("phase.soon before each phase change, and bids after it carry the new phase", async () => {
    await start();
    await run(20_000); // 10 s before the 30 s phase change
    expect(ofType("phase.soon")).toEqual([
      expect.objectContaining({ nextPhaseIndex: 1, at: at(30), newResetS: 15 }),
    ]);
    await run(15_000);
    const after = ofType("bid").filter((message) => Date.parse(message.bid.at) >= T0 + 30_000);
    expect(after.length).toBeGreaterThan(0);
    for (const message of after) {
      expect(message).toMatchObject({ phaseIndex: 1, resetS: 15 });
      const shown = newDeadline({
        startedAtMs: T0,
        pausedTotalMs: 0,
        nowMs: Date.parse(message.bid.at),
        currentDeadlineMs: Date.parse(message.deadlineAt),
        phases: SIM_PHASES.fast,
        maxDurationS: 600,
      });
      expect(Date.parse(message.deadlineAt)).toBe(shown.deadlineMs); // core-ts's rule, never shorter
    }
  });

  it("the user's 201 reaches the room as bid then you, before the next bot bid", async () => {
    await start();
    await run(2_000);
    expect(await userBids()).toBe(201);
    await run(100);
    const [bid, you] = pushed();
    expect(bid).toMatchObject({
      type: "bid",
      bid: { handle: mock.db.me.handle },
      leaderHandle: mock.db.me.handle,
    });
    expect(you).toMatchObject({
      type: "you",
      seq: bid!.seq,
      isLeader: true,
      bidsUsed: 1,
      spentSantim: 1200,
      nextBidNumber: 2,
      nextFeeSantim: 300,
    });
    // A bot answers: its bid, then the user's `you` saying they are outbid.
    await run(11_000);
    const [, , botBid, outbid] = pushed();
    expect(botBid).toMatchObject({ type: "bid", seq: bid!.seq + 1 });
    expect(outbid).toMatchObject({ type: "you", seq: botBid!.seq, isLeader: false });
    expect(lastReply()[0]).toMatchObject({ type: "snapshot", seq: botBid!.seq });
  });

  it("at 0:00 closed with the leader as winner; the mock says AWARDED", async () => {
    await start();
    await run(240_000); // the bots fade out in the final phase
    const [closed] = ofType("closed");
    const bids = ofType("bid");
    expect(closed).toMatchObject({
      seq: bids.at(-1)!.seq,
      winnerHandle: bids.at(-1)!.bid.handle,
      totalBids: bids.length, // this drop's bids, not the carried-over seq
    });
    expect(Date.parse(closed!.closedAt)).toBeGreaterThanOrEqual(
      Date.parse(bids.at(-1)!.deadlineAt),
    );
    expect(mock.db.drops[DROP]!.status).toBe("AWARDED");
    expect(vi.getTimerCount()).toBe(0); // nothing runs after the end
    expect(sim.state).toMatchObject({ running: false, winner: bids.at(-1)!.bid.handle });
  });

  it("the user who bids last in the final phase wins", async () => {
    // 0.1: bots answer after 27 % of the reset, and skip their first answer in the final phase (its chance is 25 %).
    await start(() => 0.1);
    await run(82_000); // into the final phase (80 s)
    expect(ofType("closed")).toHaveLength(0);
    expect(await userBids()).toBe(201);
    await run(30_000);
    expect(ofType("closed")[0]).toMatchObject({ winnerHandle: mock.db.me.handle });
    expect(mock.db.drops[DROP]!.winnerHandle).toBe(mock.db.me.handle);
  });

  it("stop and restart leave no timer behind; a new drop starts above the sent seqs", async () => {
    await start();
    await run(25_000);
    const highest = Math.max(...pushed().map((message) => message.seq));
    await sim.stop();
    expect(vi.getTimerCount()).toBe(0);
    const count = pushed().length;
    await run(60_000);
    expect(pushed()).toHaveLength(count); // nothing sent after Stop (review S1/Q2)
    await sim.start("fast");
    const [snapshot, you] = lastReply();
    expect(snapshot!.seq).toBeGreaterThanOrEqual(highest);
    expect(you!.seq).toBe(snapshot!.seq);
    expect(mock.db.myDrops[DROP]).toMatchObject({ bidsUsed: 0 });
  });

  it("a new drop starts above the seq the room was shown before (a demo room the mock was aligned to)", async () => {
    mock.db.drops[DROP]!.bidCount = 3411; // a room above the fixture's feed, as alignMock left the mock
    await start();
    const [snapshot, you] = lastReply();
    expect(snapshot!.seq).toBe(3411);
    expect(you!.seq).toBe(3411); // not older than the room's last `you`: the client applies it
    expect(snapshot).toMatchObject({ bidCount: 0, leaderHandle: null }); // this drop's bids (review Q3/C2)
    await run(11_000);
    expect(ofType("bid")[0]).toMatchObject({ seq: 3412, bidCount: 1 });
  });

  it("every phase.soon goes 10 s before its phase (review S3)", async () => {
    await start();
    await run(75_000);
    expect(ofType("phase.soon").map((m) => [m.nextPhaseIndex, m.at, m.serverTime])).toEqual([
      [1, at(30), at(20)],
      [2, at(60), at(50)],
      [3, at(80), at(70)],
    ]);
  });

  it("after the close the reply is frozen at the close: deadlineAt = closedAt, no next phase (review C1/L4)", async () => {
    await start();
    await run(240_000);
    const [closed] = ofType("closed");
    const [snapshot] = lastReply();
    expect(snapshot).toMatchObject({
      status: "AWARDED",
      deadlineAt: closed!.closedAt,
      nextPhaseAt: null,
      bidCount: closed!.totalBids,
    });
  });

  it("Stop waits for the sends already queued (review Q1)", async () => {
    let release!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    sim = createSimulatedDrop({
      mocks: mock,
      control: async (operation) => {
        operations.push(operation as Operation);
        if (operation.do === "push") await held;
      },
      dropId: DROP,
      random: () => 0.5,
    });
    await sim.start("fast");
    await run(11_000); // a bot bids: its push waits
    let stopped = false;
    void sim.stop().then(() => (stopped = true));
    await run(0);
    expect(stopped).toBe(false);
    release();
    await run(0);
    expect(stopped).toBe(true);
  });

  it("a start the fake server refuses doesn't start: it rejects, no timer runs (review Q4)", async () => {
    sim = createSimulatedDrop({
      mocks: mock,
      control: async () => {
        throw new Error("fake live server down");
      },
      dropId: DROP,
    });
    await expect(sim.start("fast")).rejects.toThrow("fake live server down");
    expect(vi.getTimerCount()).toBe(0);
    expect(sim.state.running).toBe(false);
  });
});
