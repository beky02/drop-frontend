// F04b: the top-up stub A4b uses (F07 builds B2–B4 on it): create the order with its own key, hand the server's
// payload to telebirr unchanged, then poll the order — the balance is the server's, never the sheet's.
import { MOCK_BASE_URL, createApiClient, newIdempotencyKey } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { TelebirrError } from "@drop/telebirr";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { runTopup } from "./use-topup";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
const fast = { pollMs: 1, pollLimit: 60 };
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
