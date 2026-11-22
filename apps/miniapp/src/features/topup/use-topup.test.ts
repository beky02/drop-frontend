// F04b: the top-up stub A4b uses (F07 builds B2–B4 on it): create the order with its own key, hand the server's
// payload to telebirr unchanged, then poll the order — the balance is the server's, never the sheet's.
import { MOCK_BASE_URL, createApiClient, newIdempotencyKey } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { TelebirrError } from "@drop/telebirr";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { actingAs } from "../../lib/acting-as";
import { memoryStorage } from "../../test/app";
import { createPendingTopups } from "./pending-topup";
import { checkTopup, runTopup } from "./use-topup";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
const keptOrders = () => {
  const storage = memoryStorage();
  return createPendingTopups(() => storage);
};
const fast = {
  pollMs: 1,
  pollLimit: 60,
  as: actingAs({ getSnapshot: () => ({ identity: 0 }) }, 0),
  pending: keptOrders(),
};
const ops = () => mock.log.map((entry) => entry.op);

describe("runTopup", () => {
  it("creates the order with its key and amount, pays with the server's payload as it came, and polls until PAID", async () => {
    const bridge = createMockTelebirr();
    const key = newIdempotencyKey();
    const result = await runTopup({ api, bridge, key, amountSantim: 5000, ...fast });
    expect(result.sheet).toBe("success");
    expect(result.order).toMatchObject({
      amountSantim: 5000,
      status: "PAID",
      balanceAfterSantim: 13500,
    });
    const create = mock.log[0]!;
    expect(create).toMatchObject({ op: "POST /wallet/topups", idempotencyKey: key });
    expect(create.body).toEqual({ amountSantim: 5000 });
    expect(bridge.calls.pay).toEqual([
      { mock: true, orderId: result.order.id, amountSantim: 5000 },
    ]);
    // The mock answers PENDING once, then PAID: two polls, and the balance moved once, on the server.
    expect(ops()).toEqual([
      "POST /wallet/topups",
      "GET /wallet/topups/{orderId}",
      "GET /wallet/topups/{orderId}",
    ]);
    expect(mock.db.wallet.balanceSantim).toBe(13500);
  });

  it("FAILED and EXPIRED come back as the server's status, whatever the sheet said", async () => {
    for (const outcome of ["FAILED", "EXPIRED"] as const) {
      mock.db.topupOutcome = outcome;
      const result = await runTopup({
        api,
        bridge: createMockTelebirr({ payOutcome: "success" }),
        key: newIdempotencyKey(),
        amountSantim: 10000,
        ...fast,
      });
      expect(result.order.status).toBe(outcome);
      mock.reset();
    }
  });

  it("still PENDING after the last poll: PENDING (never FAILED — it may yet be paid)", async () => {
    mock.db.topupPendingPolls = 1000;
    const result = await runTopup({
      api,
      bridge: createMockTelebirr(),
      key: newIdempotencyKey(),
      amountSantim: 5000,
      ...fast,
      pollMs: 1,
      pollLimit: 5,
    });
    expect(result.order.status).toBe("PENDING");
    expect(ops().filter((op) => op === "GET /wallet/topups/{orderId}")).toHaveLength(5);
  });

  it("the polling stops at its time limit, however many polls are left — a minute, not 60 slow round trips (perf P3)", async () => {
    mock.db.topupPendingPolls = 100_000;
    const started = Date.now();
    const result = await runTopup({
      api,
      bridge: createMockTelebirr(),
      key: newIdempotencyKey(),
      amountSantim: 5000,
      ...fast,
      pollMs: 5,
      pollLimit: 100_000,
      maxWaitMs: 80,
    });
    expect(result.order.status).toBe("PENDING");
    expect(Date.now() - started).toBeLessThan(1000);
    expect(ops().filter((op) => op === "GET /wallet/topups/{orderId}").length).toBeLessThan(100);
  });

  it("a cancelled sheet is polled once (the server may know better), then left", async () => {
    mock.db.topupPendingPolls = 1000;
    const bridge = createMockTelebirr({ payOutcome: "cancelled" });
    const result = await runTopup({
      api,
      bridge,
      key: newIdempotencyKey(),
      amountSantim: 5000,
      ...fast,
    });
    expect(result).toMatchObject({ sheet: "cancelled", order: { status: "PENDING" } });
    expect(ops().filter((op) => op === "GET /wallet/topups/{orderId}")).toHaveLength(1);
  });

  it("a bridge that throws reads as the sheet's outcome; the server still decides", async () => {
    const declined = createMockTelebirr();
    declined.pay = () => Promise.reject(new TelebirrError("cancelled"));
    mock.db.topupPendingPolls = 1000;
    expect(
      await runTopup({
        api,
        bridge: declined,
        key: newIdempotencyKey(),
        amountSantim: 5000,
        ...fast,
      }),
    ).toMatchObject({ sheet: "cancelled", order: { status: "PENDING" } });
    mock.reset();
    const broken = createMockTelebirr();
    broken.pay = () => Promise.reject(new TelebirrError("failed"));
    expect(
      await runTopup({
        api,
        bridge: broken,
        key: newIdempotencyKey(),
        amountSantim: 5000,
        ...fast,
      }),
    ).toMatchObject({ sheet: "failed", order: { status: "PAID" } });
  });

  it("a poll that gets no answer is tried again on the next tick", async () => {
    mock.use("topupStatus:NETWORK", { once: true });
    const result = await runTopup({
      api,
      bridge: createMockTelebirr(),
      key: newIdempotencyKey(),
      amountSantim: 5000,
      ...fast,
    });
    expect(result.order.status).toBe("PAID");
  });

  it("a refused order throws before telebirr opens: nothing to pay (BALANCE_CAP)", async () => {
    mock.use("topup:BALANCE_CAP");
    const bridge = createMockTelebirr();
    await expect(
      runTopup({ api, bridge, key: newIdempotencyKey(), amountSantim: 5000, ...fast }),
    ).rejects.toMatchObject({ problem: { code: "BALANCE_CAP" } });
    expect(bridge.calls.pay).toEqual([]);
  });
});

describe("runTopup keeps the order telebirr may pay (F04c K1, K3)", () => {
  function tap() {
    let identity = 0;
    const pending = keptOrders();
    const bridge = createMockTelebirr();
    const as = actingAs({ getSnapshot: () => ({ identity }) }, 0);
    const run = () =>
      runTopup({
        api,
        bridge,
        key: newIdempotencyKey(),
        amountSantim: 5000,
        pollMs: 1,
        pollLimit: 3,
        as,
        pending,
      });
    return { bridge, pending, run, handOver: () => (identity = 1) };
  }

  it("stores the order before telebirr's sheet opens", async () => {
    const { bridge, pending, run } = tap();
    let atPay: unknown;
    bridge.pay = async (payload) => {
      atPay = { kept: pending.get(), orderId: payload.orderId };
      return "success";
    };
    const { order } = await run();
    expect(atPay).toEqual({ kept: { orderId: order.id, amountSantim: 5000 }, orderId: order.id });
  });

  it.each(["PAID", "FAILED", "EXPIRED"] as const)("%s releases it", async (outcome) => {
    mock.db.topupOutcome = outcome;
    mock.db.topupPendingPolls = 0;
    const { pending, run } = tap();
    await run();
    expect(pending.get()).toBeNull();
  });

  it("a cancelled sheet releases it after its one poll (F04b G3)", async () => {
    mock.db.topupPendingPolls = 1000;
    const { bridge, pending, run } = tap();
    bridge.payOutcome = "cancelled";
    await run();
    expect(pending.get()).toBeNull();
  });

  it.each(["success", "failed"] as const)(
    "still PENDING after a %s sheet keeps it",
    async (sheet) => {
      mock.db.topupPendingPolls = 1000;
      const { bridge, pending, run } = tap();
      bridge.payOutcome = sheet;
      const { order } = await run();
      expect(pending.get()).toEqual({ orderId: order.id, amountSantim: 5000 });
    },
  );

  it("polls without an answer keep it", async () => {
    mock.use("topupStatus:NETWORK");
    const { pending, run } = tap();
    const { order } = await run();
    expect(pending.get()).toEqual({ orderId: order.id, amountSantim: 5000 });
  });

  it("releases only its own order", async () => {
    mock.db.topupPendingPolls = 0;
    const { bridge, pending, run } = tap();
    const other = { orderId: "f0000000-0000-4000-8000-00000000aaaa", amountSantim: 10000 };
    bridge.pay = async () => {
      pending.set(other);
      return "success";
    };
    await run();
    expect(pending.get()).toEqual(other);
  });

  it("a hand-over before the create sends nothing", async () => {
    const { bridge, run, handOver } = tap();
    handOver();
    await expect(run()).rejects.toBeDefined();
    expect(ops()).toEqual([]);
    expect(bridge.calls.pay).toEqual([]);
  });

  it("a hand-over while the sheet is cancelled keeps it: its one poll never ran", async () => {
    mock.db.topupPendingPolls = 1000;
    const { bridge, pending, run, handOver } = tap();
    bridge.pay = async () => {
      handOver();
      return "cancelled";
    };
    const { order } = await run();
    expect(ops()).toEqual(["POST /wallet/topups"]);
    expect(pending.get()).toEqual({ orderId: order.id, amountSantim: 5000 });
  });

  it.each(["success", "cancelled"] as const)(
    "a hand-over while the poll after a %s sheet waits for its token: not sent, and the order kept",
    async (sheet) => {
      mock.db.topupPendingPolls = 1000;
      let identity = 0;
      let calls = 0;
      const waiting = createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => {
          calls += 1;
          if (calls === 1) return "t"; // the create
          identity = 1; // the session handed over while this request waited
          return "t-next";
        },
      });
      const pending = keptOrders();
      const { order } = await runTopup({
        api: waiting,
        bridge: createMockTelebirr({ payOutcome: sheet }),
        key: newIdempotencyKey(),
        amountSantim: 5000,
        pollMs: 1,
        pollLimit: 3,
        as: actingAs({ getSnapshot: () => ({ identity }) }, 0),
        pending,
      });
      expect(ops()).toEqual(["POST /wallet/topups"]);
      expect(pending.get()).toEqual({ orderId: order.id, amountSantim: 5000 });
    },
  );

  it("a hand-over ends the polling at once: the next identity's button isn't busy for a minute", async () => {
    mock.db.topupPendingPolls = 100_000;
    let identity = 0;
    const bridge = createMockTelebirr();
    bridge.pay = async () => {
      identity = 1;
      return "success";
    };
    const started = Date.now();
    await runTopup({
      api,
      bridge,
      key: newIdempotencyKey(),
      amountSantim: 5000,
      pollMs: 5,
      pollLimit: 100_000,
      maxWaitMs: 3000,
      as: actingAs({ getSnapshot: () => ({ identity }) }, 0),
      pending: keptOrders(),
    });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it("checkTopup after a hand-over sends nothing", async () => {
    const handedOver = actingAs({ getSnapshot: () => ({ identity: 1 }) }, 0);
    await expect(
      checkTopup(api, "f0000000-0000-4000-8000-00000000aaaa", handedOver),
    ).rejects.toMatchObject({ problem: { code: "UNKNOWN" } });
    expect(ops()).toEqual([]);
  });
});
