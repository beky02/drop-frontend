// The simulated drop (F06g, F06h) on fake timers: the shared mock's own join and bid handlers answer the user, a
// recorder stands in for the fake live server's control API, and every pushed or replied message is checked against
// the contract.
import {
  MOCK_BASE_URL,
  createApiClient,
  idempotencyHeader,
  newIdempotencyKey,
  unwrap,
} from "@drop/api";
import { FIXTURE_IDS, createMockApi, mockHash, type MockApi } from "@drop/api/mocks";
import { newDeadline } from "@drop/core-ts";
import type { DropMessage } from "@drop/live";
import { createSchemaValidator } from "@drop/live/validate";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  SIM_LEAD_S,
  SIM_PHASES,
  SIM_SHORT,
  createSimulatedDrop,
  pushFor,
  replyOf,
  type RoomView,
  type SimulatedDrop,
} from "./sim";
import { liveStory } from "@drop/live/testing";

const DROP = FIXTURE_IDS.galaxy;
/** The fast drop's start: "Run a drop" is tapped the lead before it. */
const T0 = Date.UTC(2026, 10, 23, 18, 0, 0);
const LEAD_MS = SIM_LEAD_S.fast * 1000;
/** The fast drop's last phase: LAST (F25b). */
const LAST_INDEX = SIM_PHASES.fast.length - 1;
const checkServer = createSchemaValidator("ServerMessage");

type Operation = { do: string; messages?: DropMessage[]; dropId?: string };

let mock: MockApi;
let operations: Operation[];
let sim: SimulatedDrop;
/** The mock's result and award when `closed` was pushed (the result page reads them right after it). */
let atClosed: { result: unknown; claim: unknown } | null;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(T0 - LEAD_MS);
  mock = createMockApi();
  operations = [];
  atClosed = null;
});
afterEach(() => {
  sim?.stop();
  vi.useRealTimers();
});

/** The fake live server's control API: every call recorded. */
const record = async (operation: { do: string }) => {
  operations.push(operation as Operation);
  const messages = (operation as Operation).messages ?? [];
  if (operation.do === "push" && messages.some((message) => message.type === "closed")) {
    atClosed = {
      result: structuredClone(mock.db.results[DROP]),
      claim: structuredClone(mock.db.claims[DROP]),
    };
  }
};

/** "Run a drop" (fast), the lead before T0. `random` 0.5: a bot answers after 55 % of the reset (20 % + 0.5 × 70 %). */
function schedule(random: () => number = () => 0.5) {
  sim = createSimulatedDrop({ mocks: mock, control: record, dropId: DROP, random });
  return sim.start("fast");
}

/** Scheduled, joined through the mock, and started at T0 (F06g's tests start here); the log starts at the start. */
async function start(random: () => number = () => 0.5) {
  await schedule(random);
  expect(await userJoins()).toBe(201);
  await run(LEAD_MS);
  expect(mock.db.drops[DROP]!.status).toBe("LIVE");
  operations.length = 0;
}
const run = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const pushed = () => operations.filter((op) => op.do === "push").flatMap((op) => op.messages!);
const ofType = <T extends DropMessage["type"]>(type: T) =>
  pushed().filter((message): message is Extract<DropMessage, { type: T }> => message.type === type);
const lastReply = () => operations.filter((op) => op.do === "reply").at(-1)!.messages!;
const at = (s: number) => new Date(T0 + s * 1000).toISOString();

const client = () =>
  createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-1", fetch: mock.fetch });

/** A4's confirm, answered by the mock's own join handler (the entry fee, the count). */
async function userJoins() {
  const { response } = await client().POST("/drops/{dropId}/registrations", {
    params: { path: { dropId: DROP }, header: idempotencyHeader(newIdempotencyKey()) },
  });
  return response.status;
}

/** The user's tap, answered by the mock's own handler (its ladder, balance and feed). */
async function userBids() {
  const api = client();
  const mine = mock.db.myDrops[DROP]!;
  const { response } = await api.POST("/drops/{dropId}/bids", {
    params: { path: { dropId: DROP }, header: idempotencyHeader(newIdempotencyKey()) },
    body: { expectedBidNumber: mine.bidsUsed + 1, useFreeToken: false },
  });
  return response.status;
}

describe("the simulated drop (F06g, F06h)", () => {
  it("Run a drop schedules the Galaxy A17: SCHEDULED in the mock; the user isn't in it, so the reply is empty (0.13.0)", async () => {
    await schedule();
    expect(operations.map((op) => op.do)).toEqual(["reset", "reply"]);
    // 0.13.0 (B21): a SCHEDULED drop the user hasn't joined gets lifecycle messages only, no snapshot.
    expect(lastReply()).toEqual([]);
    expect(mock.db.drops[DROP]).toMatchObject({
      status: "SCHEDULED",
      startAt: at(0),
      registrationClosesAt: at(0),
      deadlineAt: null,
      winnerHandle: null,
    });
    expect(mock.db.myDrops[DROP]).toBeUndefined();
    expect(mock.db.results[DROP]).toBeUndefined();
    // Home: first under Upcoming (it starts before the LG TV), gone from Live now.
    const tab = async (status: "live" | "upcoming") =>
      (await unwrap(client().GET("/drops", { params: { query: { status } } }))).items.map(
        (d) => d.id,
      );
    expect((await tab("upcoming"))[0]).toBe(DROP);
    expect(await tab("live")).not.toContain(DROP);
    // Nothing happens before the start: no bot, no clock.
    await run(LEAD_MS - 100);
    expect(pushed()).toEqual([]);
    expect(sim.state).toMatchObject({
      running: true,
      stage: "scheduled",
      startAt: at(0),
      phaseIndex: null,
    });
  });

  it("a join through the mock is pushed as registered, and the reply gets the user's you (F06h)", async () => {
    await schedule();
    expect(await userJoins()).toBe(201);
    await run(100);
    const [scheduled] = lastReply();
    expect(pushed()).toEqual([
      expect.objectContaining({ type: "registered", registeredCount: 1285, seq: scheduled!.seq }),
    ]);
    const [snapshot, you] = lastReply();
    expect(snapshot).toMatchObject({
      status: "SCHEDULED",
      isRegistered: true,
      registeredCount: 1285,
    });
    expect(you).toMatchObject({
      type: "you",
      seq: snapshot!.seq,
      isRegistered: true,
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
      nextBidNumber: 1,
      nextFeeSantim: 200,
      balanceSantim: 7500, // ETB 85 − the ETB 10 entry fee, booked by the mock
      isLeader: false,
    });
    expect([...pushed(), ...lastReply()].map(checkServer).every((why) => why === null)).toBe(true);
    await run(1_000);
    expect(ofType("registered")).toHaveLength(1); // once per change
  });

  it("at startAt the drop goes LIVE: started at the snapshot's seq, the LIVE reply, then the bots (F06h)", async () => {
    await schedule();
    expect(await userJoins()).toBe(201);
    await run(100);
    const [scheduled] = lastReply(); // the joined user's snapshot (a non-player's reply is empty, 0.13.0)
    await run(LEAD_MS - 100);
    const [started] = ofType("started");
    expect(started).toMatchObject({
      seq: scheduled!.seq, // the client applies a lifecycle event only at the seq it holds
      startedAt: at(0),
      deadlineAt: at(20),
      resetS: 20,
    });
    expect(checkServer(started!)).toBeNull();
    expect(mock.db.drops[DROP]).toMatchObject({ status: "LIVE", deadlineAt: at(20) });
    const [snapshot, you] = lastReply();
    expect(snapshot).toMatchObject({
      status: "LIVE",
      startedAt: at(0),
      deadlineAt: at(20),
      phaseIndex: 0,
      resetS: 20,
      nextPhaseAt: at(30),
      isRegistered: true,
    });
    expect(you).toMatchObject({ bidsUsed: 0, nextBidNumber: 1, nextFeeSantim: 200 });
    expect(ofType("bid")).toHaveLength(0);
    await run(11_000);
    expect(ofType("bid")).toHaveLength(1);
  });

  it("money agrees: the join and each accepted bid lower the one balance the room's you, /wallet and /drops/{id}/me read (F06h AC 3)", async () => {
    await start();
    await run(2_000);
    expect(await userBids()).toBe(201); // bid 1, ETB 2
    await run(11_100); // a bot outbids
    expect(await userBids()).toBe(201); // bid 2, ETB 3
    await run(100);
    const you = ofType("you").at(-1)!;
    const wallet = await unwrap(client().GET("/wallet"));
    const mine = await unwrap(
      client().GET("/drops/{dropId}/me", { params: { path: { dropId: DROP } } }),
    );
    expect(you).toMatchObject({ bidsUsed: 2, spentSantim: 1500, balanceSantim: 7000 });
    expect(wallet.balanceSantim).toBe(you.balanceSantim); // ETB 85 − 10 − 2 − 3
    expect(mine).toMatchObject({ bidsUsed: you.bidsUsed, spentSantim: you.spentSantim });
  });

  it("a top-up the mock credits reaches the room: the user's you and the reply with the new balance, once (F06c B3)", async () => {
    await start();
    const before = mock.db.wallet.balanceSantim;
    // B2's Pay, then the polls until the mock's PAID books it (no bid, so no bid message carries it).
    const api = client();
    const order = await unwrap(
      api.POST("/wallet/topups", {
        params: { header: idempotencyHeader(newIdempotencyKey()) },
        body: { amountSantim: 5000 },
      }),
    );
    let status = order.status;
    for (let poll = 0; poll < 5 && status === "PENDING"; poll += 1) {
      status = (
        await unwrap(
          api.GET("/wallet/topups/{orderId}", { params: { path: { orderId: order.id } } }),
        )
      ).status;
    }
    expect(status).toBe("PAID");
    expect(mock.db.wallet.balanceSantim).toBe(before + 5000);
    expect(ofType("you")).toHaveLength(0);
    await run(100);
    expect(ofType("you")).toEqual([
      expect.objectContaining({ balanceSantim: before + 5000, bidsUsed: 0 }),
    ]);
    expect(lastReply()[1]).toMatchObject({ type: "you", balanceSantim: before + 5000 });
    expect(
      pushed()
        .map(checkServer)
        .every((why) => why === null),
    ).toBe(true);
    await run(1_000);
    expect(ofType("you")).toHaveLength(1);
  });

  it("a user who didn't join watches: the drop starts and closes, their result has mine null (F06h)", async () => {
    await schedule();
    await run(LEAD_MS + 240_000);
    expect(ofType("closed")).toHaveLength(1);
    const replies = operations.filter((op) => op.do === "reply").map((op) => op.messages!);
    expect(replies.every((messages) => messages.every((m) => m.type !== "you"))).toBe(true);
    expect(mock.db.results[DROP]).toMatchObject({ status: "AWARDED", mine: null });
    expect(mock.db.claims[DROP]).toBeUndefined();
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
    // F06h: the result D2 reads — a bot won; the user joined with no bid.
    expect(mock.db.results[DROP]).toMatchObject({
      status: "AWARDED",
      winnerHandle: closed!.winnerHandle,
      totalBids: closed!.totalBids,
      mine: { won: false, bidsUsed: 0, spentSantim: 1000 },
    });
    expect(mock.db.claims[DROP]).toBeUndefined();
    expect(vi.getTimerCount()).toBe(0); // nothing runs after the end
    expect(sim.state).toMatchObject({ running: false, winner: bids.at(-1)!.bid.handle });
  });

  it("the fast drop: five phases, resets never increasing and at least 10 s, the last a LAST at 0:10; no hard stop (F25b)", () => {
    const phases = SIM_PHASES.fast; // each with its kind (0.13.28)
    expect(phases.map((phase) => phase.kind)).toEqual([
      "WARMUP",
      "HEATING",
      "HOT",
      "FINAL",
      "LAST",
    ]);
    phases.forEach((phase, i) => {
      expect(phase.resetS).toBeGreaterThanOrEqual(10);
      if (i > 0) expect(phase.resetS).toBeLessThanOrEqual(phases[i - 1]!.resetS);
    });
    expect(phases.at(-1)!.resetS).toBe(10);
  });

  it("e2e's short drop (F66b item 8): the fast drop's rules — five phases, resets ≥ 10 s and never increasing, a LAST at 0:10 — in 40 s, after a 30 s lead", () => {
    const { phases, leadS } = SIM_SHORT;
    expect(phases.map((phase) => phase.kind)).toEqual(SIM_PHASES.fast.map((phase) => phase.kind));
    phases.forEach((phase, i) => {
      expect(phase.resetS).toBeGreaterThanOrEqual(10);
      if (i > 0) expect(phase.resetS).toBeLessThanOrEqual(phases[i - 1]!.resetS);
    });
    expect(phases.at(-1)).toMatchObject({ kind: "LAST", resetS: 10, fromS: 40 });
    expect(leadS).toBe(30);
  });

  it("short: starts after its lead and runs through all five phases to LAST and the close (F66b item 8)", async () => {
    sim = createSimulatedDrop({
      mocks: mock,
      control: record,
      dropId: DROP,
      random: () => 0.5,
      short: true,
    });
    await sim.start("fast");
    expect(await userJoins()).toBe(201);
    await run(SIM_SHORT.leadS * 1000 - 1000);
    expect(mock.db.drops[DROP]!.status).toBe("SCHEDULED");
    await run(1000);
    expect(mock.db.drops[DROP]!.status).toBe("LIVE");
    operations.length = 0;
    for (let i = 0; i < 200 && ofType("closed").length === 0; i += 1) await run(1_000);
    expect(ofType("phase.soon").map((message) => message.nextPhaseIndex)).toEqual([1, 2, 3, 4]);
    expect(ofType("bid").some((message) => message.phaseIndex === LAST_INDEX)).toBe(true);
    expect(ofType("closed")).toHaveLength(1);
  });

  it("the fast drop runs through all five phases to LAST, then ends on the clock with no hard stop (F25b)", async () => {
    await start(); // 0.5: the bots bid twice in the last phase, then give up
    for (let i = 0; i < 400 && ofType("closed").length === 0; i += 1) await run(1_000);
    expect(ofType("phase.soon").map((message) => message.nextPhaseIndex)).toEqual([1, 2, 3, 4]);
    expect(ofType("phase.soon").at(-1)).toMatchObject({ newResetS: 10 });
    const last = ofType("bid").filter((message) => message.phaseIndex === LAST_INDEX);
    expect(last.length).toBeGreaterThan(0);
    expect(last.every((message) => message.resetS === 10)).toBe(true);
    const [closed] = ofType("closed");
    // On the clock: the close is the last bid's deadline, nothing earlier.
    expect(closed!.closedAt).toBe(ofType("bid").at(-1)!.deadlineAt);
    expect(mock.db.drops[DROP]!.maxDurationS).toBeNull();
  });

  it("Postpone keeps the drop SCHEDULED, moves its start on, keeps the first as postponedFromStartAt and sends postponed (B25; F25b)", async () => {
    await schedule();
    expect(await userJoins()).toBe(201);
    await run(10_000);
    // The room holds the snapshot at this seq: a `postponed` at another seq would be a gap to the client (review L3).
    const held = lastReply().find((message) => message.type === "snapshot")!.seq;
    expect(sim.postpone()).toBe(true);
    await run(0);
    const moved = T0 + LEAD_MS; // the first start (T0), moved on by the lead
    const [postponed] = ofType("postponed");
    expect(postponed!.seq).toBe(held);
    expect(postponed).toMatchObject({
      type: "postponed",
      startAt: new Date(moved).toISOString(),
      postponedFromStartAt: new Date(T0).toISOString(),
    });
    expect(checkServer(postponed)).toBeNull();
    expect(mock.db.drops[DROP]).toMatchObject({
      status: "SCHEDULED",
      startAt: new Date(moved).toISOString(),
      postponedFromStartAt: new Date(T0).toISOString(),
    });
    expect(mock.db.myDrops[DROP]).toBeDefined(); // the entry carries over
    expect(sim.state).toMatchObject({ stage: "scheduled", startAt: new Date(moved).toISOString() });
    // Nothing starts at the first start; the drop starts at the new one.
    await run(T0 - Date.now() + 1_000);
    expect(ofType("started")).toHaveLength(0);
    await run(moved - Date.now() + 100);
    expect(ofType("started")[0]).toMatchObject({ startedAt: new Date(moved).toISOString() });
  });

  it("a postpone during Run a drop's wait for the fake server still wins: the drop starts at the new start (review Q2)", async () => {
    sim = createSimulatedDrop({ mocks: mock, control: record, dropId: DROP, random: () => 0.5 });
    const starting = sim.start("fast");
    sim.postpone(); // the run exists and is scheduled while its reply is on its way
    await starting;
    const moved = T0 + LEAD_MS;
    await run(T0 - Date.now() + 1_000);
    expect(ofType("started")).toHaveLength(0);
    await run(moved - Date.now() + 100);
    expect(ofType("started")[0]).toMatchObject({ startedAt: new Date(moved).toISOString() });
  });

  it("Postpone does nothing once the drop is live", async () => {
    await start();
    await run(LEAD_MS + 1_000);
    expect(sim.postpone()).toBe(false);
    await run(0);
    expect(ofType("postponed")).toHaveLength(0);
    expect(sim.state.stage).toBe("live");
  });

  it("the user who bids last in the final phase wins", async () => {
    // 0.1: bots answer after 27 % of the reset, and skip their first answer in the final phase (its chance is 25 %).
    await start(() => 0.1);
    await run(97_000); // into the last phase (LAST from 95 s)
    expect(ofType("closed")).toHaveLength(0);
    expect(await userBids()).toBe(201);
    await run(30_000);
    const [closed] = ofType("closed");
    expect(closed).toMatchObject({ winnerHandle: mock.db.me.handle });
    expect(mock.db.drops[DROP]!.winnerHandle).toBe(mock.db.me.handle);
    // F06h AC 1: the result and the award were in the mock before `closed` went out (the room then reads them).
    const feed = mock.db.bids[DROP]!;
    expect(closed!.finalHash).toBe(feed.at(-1)!.hash); // the head of the chain, as log.csv ends
    expect(closed!.finalHash).toBe(mockHash(closed!.seq));
    expect(atClosed!.result).toEqual({
      dropId: DROP,
      code: mock.db.drops[DROP]!.code,
      status: "AWARDED",
      winnerHandle: mock.db.me.handle,
      closedAt: closed!.closedAt,
      endedAt: closed!.closedAt, // 0.13.9's fields (B19b): the user's last bid won
      totalBids: closed!.totalBids,
      finalHash: closed!.finalHash,
      winningBid: {
        seq: feed.at(-1)!.seq, // the log's last row, the user's
        handle: mock.db.me.handle,
        acceptedAt: feed.at(-1)!.acceptedAt,
      },
      bidderCount: new Set(feed.map((bid) => bid.handle)).size,
      winnerBidsUsed: 1,
      winnerSpentSantim: 1200,
      winnerPhoneMask: null,
      cancelReason: null,
      refundedSantim: null,
      mine: { won: true, bidsUsed: 1, spentSantim: 1200 },
    });
    expect(atClosed!.claim).toMatchObject({ dropId: DROP, status: "UNCLAIMED" });
  });

  it("each send sets the reply before its push: a sub the push causes (a gap) gets the new state (review L1)", async () => {
    await start();
    await run(11_000); // a bot bids
    const ops = operations.map((op) => [op.do, op.messages?.[0]?.seq]);
    const push = ops.findIndex(([kind]) => kind === "push");
    expect(push).toBeGreaterThan(0);
    expect(ops[push - 1]).toEqual(["reply", ops[push]![1]]); // the reply at the bid's seq, first
  });

  it("closedAt is the last deadline, also when the timer fires late (a hidden tab; review C2)", async () => {
    // 0.1: the first bot bid in the final phase is the last (the next answer is skipped).
    await start(() => 0.1);
    await run(95_000);
    const finalBid = () => ofType("bid").find((message) => message.phaseIndex === LAST_INDEX);
    for (let i = 0; i < 100 && !finalBid(); i += 1) await run(100);
    const deadline = Date.parse(finalBid()!.deadlineAt);
    expect(ofType("bid").at(-1)).toBe(finalBid());
    const timerNow = Date.now();
    vi.setSystemTime(timerNow + 5_000); // the clock runs 5 s ahead of the timers: the deadline timer fires late
    await run(deadline - timerNow + 100);
    const [closed] = ofType("closed");
    expect(closed!.closedAt).toBe(new Date(deadline).toISOString());
    expect(mock.db.results[DROP]!.closedAt).toBe(closed!.closedAt);
    expect(lastReply()[0]).toMatchObject({ deadlineAt: closed!.closedAt });
  });

  it("a bot's turn sends the user's bid the watch hasn't seen yet first (F06g review L6)", async () => {
    // A bot answers 11.05 s after the start (20 % + 0.5036 × 70 % of 20 s): between two looks of the watch.
    await start(() => 0.5035714285714286);
    await run(11_020); // just after the watch's look at 11.0 s
    expect(await userBids()).toBe(201);
    await run(30); // the bot's turn, before the watch's next look
    const [userBid, userYou, botBid, outbid] = pushed();
    expect(userBid).toMatchObject({ type: "bid", bid: { handle: mock.db.me.handle } });
    expect(userYou).toMatchObject({ type: "you", seq: userBid!.seq, isLeader: true });
    expect(botBid).toMatchObject({ type: "bid", seq: userBid!.seq + 1 });
    expect(botBid).not.toMatchObject({ bid: { handle: mock.db.me.handle } });
    expect(outbid).toMatchObject({ type: "you", seq: botBid!.seq, isLeader: false });
  });

  it("a bid in the last 100 ms before 0:00 moves the deadline instead of closing (F06g review L6)", async () => {
    // 0.5: bots bid twice in the final phase, then give up (their skip chance passes 0.5 at the third answer).
    await start();
    await run(95_000);
    const finalBids = () => ofType("bid").filter((message) => message.phaseIndex === LAST_INDEX);
    for (let i = 0; i < 200 && finalBids().length < 2; i += 1) await run(100);
    expect(finalBids()).toHaveLength(2); // bounded: a regression fails here, not on the test's timeout
    const lastDeadline = Date.parse(finalBids().at(-1)!.deadlineAt);
    await run(lastDeadline - 30 - Date.now()); // 30 ms before 0:00, after the watch's last look
    expect(await userBids()).toBe(201);
    await run(40); // 0:00 passes: the deadline timer finds the bid
    expect(ofType("closed")).toHaveLength(0);
    expect(ofType("bid").at(-1)).toMatchObject({ bid: { handle: mock.db.me.handle } });
    await run(10_100); // LAST's reset, with no bot left
    expect(ofType("closed")[0]).toMatchObject({ winnerHandle: mock.db.me.handle });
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
    expect(lastReply()).toEqual([]); // a new drop: not joined yet, so lifecycle messages only (0.13.0)
    expect(mock.db.myDrops[DROP]).toBeUndefined();
    expect(await userJoins()).toBe(201);
    await run(100);
    const [snapshot] = lastReply();
    expect(snapshot!.seq).toBeGreaterThanOrEqual(highest);
    expect(snapshot).toMatchObject({ status: "SCHEDULED", bidCount: 0 });
  });

  it("a new drop starts above the seq the room was shown before (a demo room the mock was aligned to)", async () => {
    mock.db.drops[DROP]!.bidCount = 3411; // a room above the fixture's feed, as alignMock left the mock
    await schedule();
    expect(lastReply()).toEqual([]); // not joined: lifecycle messages only (0.13.0)
    expect(await userJoins()).toBe(201);
    await run(100);
    const [snapshot, you] = lastReply();
    expect(snapshot).toMatchObject({ seq: 3411, bidCount: 0, leaderHandle: null }); // review Q3/C2
    expect(you!.seq).toBe(3411); // not older than the room's last `you`: the client applies it
    expect(ofType("registered")[0]!.seq).toBe(3411);
    await run(LEAD_MS - 100);
    expect(ofType("started")[0]!.seq).toBe(3411);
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
    await run(LEAD_MS); // the start: its push waits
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
    // The mock as the page had it (the fixture's live drop), not a scheduled drop that never starts (review Q4).
    expect(mock.db.drops[DROP]!.status).toBe("LIVE");
    expect(mock.db.myDrops[DROP]).toMatchObject({ bidsUsed: 4 });
  });
});

// F23a (0.13.0, B21): what a user who hasn't joined gets from the sim — the lobby, never the room.
describe("the sim for a user who hasn't joined (F23a)", () => {
  const T = Date.parse("2026-11-27T10:00:00.000Z");
  const viewAt = (status: "LIVE" | "PAUSED" | "SCHEDULED" | "AWARDED"): RoomView => ({
    status,
    startAtMs: T - 30_000,
    startedAtMs: status === "SCHEDULED" ? null : T - 30_000,
    deadlineMs: status === "SCHEDULED" ? null : T + 15_000,
    phases: SIM_PHASES.fast,
    seq: 40,
    bidCount: 40,
    leader: "Meron_19",
  });
  const freshDb = () => {
    const db = createMockApi().db;
    delete db.myDrops[DROP];
    return db;
  };

  it("a sub gets the lobby while LIVE or PAUSED, nothing while SCHEDULED, the snapshot once ended", () => {
    const db = freshDb();
    const [lobby] = replyOf(db, DROP, viewAt("LIVE"), T);
    expect(replyOf(db, DROP, viewAt("LIVE"), T)).toHaveLength(1);
    expect(lobby).toMatchObject({ type: "lobby", status: "LIVE", bidCount: 40, joinOpen: true });
    expect(lobby).not.toHaveProperty("leaderHandle");
    expect(checkServer(lobby!)).toBeNull();
    expect(replyOf(db, DROP, viewAt("PAUSED"), T)[0]).toMatchObject({
      type: "lobby",
      status: "PAUSED",
    });
    expect(replyOf(db, DROP, viewAt("SCHEDULED"), T)).toEqual([]);
    expect(replyOf(db, DROP, viewAt("AWARDED"), T)[0]).toMatchObject({ type: "snapshot" });
  });

  it("the snapshot's phases carry the contract's kinds, the last LAST, as the lobby's phase (B26; F28a; F25b)", () => {
    const db = createMockApi().db; // the user is in the drop: the snapshot
    const [snapshot] = replyOf(db, DROP, viewAt("LIVE"), T);
    expect(snapshot).toMatchObject({ type: "snapshot" });
    if (snapshot?.type !== "snapshot") return;
    expect(snapshot.phases.map((phase) => phase.kind)).toEqual([
      "WARMUP",
      "HEATING",
      "HOT",
      "FINAL",
      "LAST",
    ]);
    expect(checkServer(snapshot)).toBeNull();
    const [lobby] = replyOf(freshDb(), DROP, viewAt("LIVE"), T);
    expect(lobby?.type === "lobby" && lobby.phase.kind).toBe(
      snapshot.phases[snapshot.phaseIndex!]!.kind,
    );
  });

  it("the lobby keeps a phase's own kind, and a null kind stays null, never a name from the index (review C1/L6; 0.13.28)", () => {
    const named = {
      ...viewAt("LIVE"),
      phases: SIM_PHASES.fast.map((p) => ({ ...p, kind: "HOT" as const })),
    };
    const [lobby] = replyOf(freshDb(), DROP, named, T);
    expect(lobby?.type === "lobby" && lobby.phase.kind).toBe("HOT");
    // A drop whose phases have no kind (6–8 phases, 0.13.28): its lobby has none either, never a name from the index.
    const unnamed = {
      ...viewAt("LIVE"),
      phases: [...SIM_PHASES.fast, { fromS: 110, resetS: 10 }].map((p) => ({ ...p, kind: null })),
    };
    const [none] = replyOf(freshDb(), DROP, unnamed, T);
    expect(none?.type === "lobby" && none.phase.kind).toBeNull();
  });

  it("a push: lifecycle messages pass, bids never; a lobby after started; ticks at most once a second", () => {
    const db = freshDb();
    const story = liveStory({ dropId: DROP, startedAtMs: T - 30_000 });
    const started = pushFor(db, DROP, viewAt("LIVE"), T, [story.started()], 0);
    expect(started.messages.map((m) => m.type)).toEqual(["started", "lobby"]);
    const bid = pushFor(db, DROP, viewAt("LIVE"), T + 500, [story.bid(41, 30)], started.tickedAt);
    expect(bid.messages).toEqual([]); // within the second: nothing, and never the bid itself
    const later = pushFor(
      db,
      DROP,
      viewAt("LIVE"),
      T + 1000,
      [story.bid(42, 31)],
      started.tickedAt,
    );
    expect(later.messages.map((m) => m.type)).toEqual(["lobby.tick"]);
    expect(later.messages.every((m) => checkServer(m) === null)).toBe(true);
    // Joined: the room's messages as they are.
    db.myDrops[DROP] = {
      registeredAt: new Date(T).toISOString(),
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
    };
    expect(
      pushFor(db, DROP, viewAt("LIVE"), T, [story.bid(43, 32)], 0).messages.map((m) => m.type),
    ).toEqual(["bid"]);
  });
});
