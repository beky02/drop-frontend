// F04b: the top-up stub A4b uses (F07 builds B2–B4 on it): create the order with its own key, hand the server's
// payload to telebirr unchanged, then poll the order — the balance is the server's, never the sheet's.
import { MOCK_BASE_URL, createApiClient, newIdempotencyKey } from "@drop/api";
import { setupMockServer } from "@drop/api/mocks/node";
import { TelebirrError } from "@drop/telebirr";
import { createMockTelebirr } from "@drop/telebirr/mock";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { actingAs } from "../../lib/acting-as";
import { memoryStorage, problem } from "../../test/app";
import { createPendingTopups, type OwnerTopups } from "./pending-topup";
import { checkTopup, runTopup as runBegun } from "./use-topup";
import { deadlineIn } from "../../lib/answer-by";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "t" });
const fast = {
  pollMs: 1,
  pollLimit: 60,
  as: actingAs({ getSnapshot: () => ({ identity: 0 }) }, 0),
};
const ops = () => mock.log.map((entry) => entry.op);
const USER = "a0000000-0000-4000-8000-000000000042";
const keptOrders = () => {
  const storage = memoryStorage();
  return createPendingTopups(() => storage).of(USER);
};

/** The priced tap writes the create down, then runs it (F04d D1). A fresh owner's record unless a test gives one. */
function runTopup({
  pending = keptOrders(),
  ...options
}: Omit<Parameters<typeof runBegun>[0], "pending"> & { pending?: OwnerTopups }) {
  pending.begin(options.amountSantim, options.key);
  return runBegun({ ...options, pending });
}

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
      { mock: "true", orderId: result.order.id, amountSantim: "5000" },
    ]);
    // The mock answers PENDING once, then PAID: two polls, and the balance moved once, on the server.
    expect(ops()).toEqual([
      "POST /wallet/topups",
      "GET /wallet/topups/{orderId}",
      "GET /wallet/topups/{orderId}",
    ]);
    expect(mock.db.wallet.balanceSantim).toBe(13500);
  });

  it("no poll answered: the result is the created order without its payload (review SEC2)", async () => {
    mock.use("topupStatus:NETWORK");
    const result = await runTopup({
      api,
      bridge: createMockTelebirr(),
      key: newIdempotencyKey(),
      amountSantim: 5000,
      ...fast,
      pollLimit: 2,
    });
    expect(result.order).toMatchObject({ status: "PENDING", amountSantim: 5000 });
    // The payload went to the bridge only, not into the mutation cache.
    expect(result.order.telebirrPayload).toBeNull();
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

describe("runTopup speaks only for the tap's identity (F04c K1)", () => {
  function tap() {
    let identity = 0;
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
      });
    return { bridge, run, handOver: () => (identity = 1) };
  }

  it("a hand-over before the create sends nothing", async () => {
    const { bridge, run, handOver } = tap();
    handOver();
    await expect(run()).rejects.toBeDefined();
    expect(ops()).toEqual([]);
    expect(bridge.calls.pay).toEqual([]);
  });

  it("a hand-over while the sheet is open: never polled", async () => {
    mock.db.topupPendingPolls = 1000;
    const { bridge, run, handOver } = tap();
    bridge.pay = async () => {
      handOver();
      return "cancelled";
    };
    expect((await run()).order.status).toBe("PENDING");
    expect(ops()).toEqual(["POST /wallet/topups"]);
  });

  it.each(["success", "cancelled"] as const)(
    "a hand-over while the poll after a %s sheet waits for its token: not sent",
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
      await runTopup({
        api: waiting,
        bridge: createMockTelebirr({ payOutcome: sheet }),
        key: newIdempotencyKey(),
        amountSantim: 5000,
        pollMs: 1,
        pollLimit: 3,
        as: actingAs({ getSnapshot: () => ({ identity }) }, 0),
      });
      expect(ops()).toEqual(["POST /wallet/topups"]);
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

describe("runTopup keeps the order telebirr may pay (F04d D1)", () => {
  function tap(client = api) {
    let identity = 0;
    let shown = true;
    const pending = keptOrders();
    const bridge = createMockTelebirr();
    const as = actingAs({ getSnapshot: () => ({ identity }) }, 0);
    const key = newIdempotencyKey();
    const run = (more: Partial<Parameters<typeof runBegun>[0]> = {}) =>
      runTopup({
        api: client,
        bridge,
        key,
        amountSantim: 5000,
        pollMs: 1,
        pollLimit: 3,
        as,
        pending,
        onScreen: () => shown,
        ...more,
      });
    return {
      bridge,
      pending,
      key,
      run,
      handOver: () => (identity = 1),
      leave: () => (shown = false),
    };
  }
  /** A client whose answers to the create a test makes up (only what the mock can't give). */
  const answering = (create: () => Response) =>
    createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => "t",
      fetch: async (request) => (request.method === "POST" ? create() : globalThis.fetch(request)),
    });
  const created = (body: object) => () =>
    Response.json(
      {
        id: "f0000000-0000-4000-8000-00000000c0de",
        amountSantim: 5000,
        status: "PENDING",
        telebirrPayload: { mock: "true" },
        ...body,
      },
      { status: 201 },
    );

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

  it("a create that wasn't written down is never sent", async () => {
    const { bridge, pending, key } = tap();
    await expect(
      runBegun({ api, bridge, key, amountSantim: 5000, pending, ...fast }),
    ).rejects.toBeDefined();
    expect(ops()).toEqual([]);
    expect(bridge.calls.pay).toEqual([]);
  });

  it("the amount sent is the amount written down, or nothing is sent", async () => {
    const { bridge, pending, key } = tap();
    pending.begin(20000, key);
    await expect(
      runBegun({ api, bridge, key, amountSantim: 5000, pending, ...fast }),
    ).rejects.toBeDefined();
    expect(ops()).toEqual([]);
  });

  it("an order that can't be written down opens no sheet (Q5)", async () => {
    const storage = memoryStorage();
    const pending = createPendingTopups(() => storage).of(USER);
    const setItem = storage.setItem.bind(storage);
    storage.setItem = (name, value) => {
      if (value.includes("orderId")) throw new DOMException("full", "QuotaExceededError");
      setItem(name, value);
    };
    const { bridge, key, run } = tap();
    await expect(run({ pending })).rejects.toBeDefined();
    expect(bridge.calls.pay).toEqual([]);
    expect(pending.opening()).toEqual({ key, amountSantim: 5000 });
  });

  it.each(["PAID", "FAILED", "EXPIRED"] as const)("%s releases it", async (outcome) => {
    mock.db.topupOutcome = outcome;
    mock.db.topupPendingPolls = 0;
    const { pending, run } = tap();
    await run();
    expect(pending.record()).toBeNull();
  });

  it("a cancelled sheet releases it after its one poll (F04b G3)", async () => {
    mock.db.topupPendingPolls = 1000;
    const { bridge, pending, run } = tap();
    bridge.payOutcome = "cancelled";
    await run();
    expect(pending.record()).toBeNull();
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

  // 0.7.0 declares the 404 ("no such order of this user"). F07b (F04e A6): asked once, not every second for a minute.
  it("a poll answered 404 ends the polling and keeps it: only the owner's check releases on that", async () => {
    const { bridge, pending, run } = tap();
    bridge.pay = async () => {
      mock.db.topups = {}; // the mock answers an order it doesn't know 404
      return "success";
    };
    const { order } = await run({ pollLimit: 60 });
    expect(ops().filter((op) => op === "GET /wallet/topups/{orderId}")).toHaveLength(1);
    expect(pending.get()).toEqual({ orderId: order.id, amountSantim: 5000 });
  });

  it("the polling ends once another screen released the order (F04e A6)", async () => {
    mock.db.topupPendingPolls = 1000;
    const { pending, run } = tap();
    let polls = 0;
    const releasing = createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => "t",
      fetch: async (request) => {
        const response = await globalThis.fetch(request);
        if (request.method === "GET" && ++polls === 1) pending.release(pending.get()!.orderId);
        return response;
      },
    });
    const { order } = await run({ api: releasing, pollLimit: 60 });
    expect(order.status).toBe("PENDING");
    expect(polls).toBe(1);
    expect(pending.record()).toBeNull();
  });

  it.each(["success", "cancelled"] as const)(
    "a status this build doesn't know after a %s sheet never reads as ended (review C6)",
    async (sheet) => {
      const unknown = createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => "t",
        fetch: async (request) => {
          const response = await globalThis.fetch(request);
          if (request.method !== "GET") return response;
          return Response.json({ ...((await response.json()) as object), status: "CLOSING" });
        },
      });
      const { bridge, pending, run } = tap(unknown);
      bridge.payOutcome = sheet;
      await run();
      // Kept, except by G3's own rule after a cancel.
      expect(pending.get() !== null).toBe(sheet === "success");
    },
  );

  it("releases only its own order", async () => {
    mock.db.topupPendingPolls = 0;
    const { bridge, pending, run } = tap();
    const other = "f0000000-0000-4000-8000-00000000aaaa";
    bridge.pay = async () => {
      pending.release(pending.get()!.orderId); // another screen's check ended it, and a new tap ordered
      pending.open(pending.begin(10000)!, other);
      return "success";
    };
    await run();
    expect(pending.get()).toEqual({ orderId: other, amountSantim: 10000 });
  });

  it.each(["success", "cancelled"] as const)(
    "a hand-over while a %s sheet is open keeps it: the server never said",
    async (sheet) => {
      mock.db.topupPendingPolls = 1000;
      const { bridge, pending, run, handOver } = tap();
      bridge.pay = async () => {
        handOver();
        return sheet;
      };
      const { order } = await run();
      expect(pending.get()).toEqual({ orderId: order.id, amountSantim: 5000 });
    },
  );

  it.each(["success", "cancelled"] as const)(
    "a hand-over while the poll after a %s sheet waits for its token keeps it",
    async (sheet) => {
      mock.db.topupPendingPolls = 1000;
      let calls = 0;
      let move = () => {};
      const waiting = createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => {
          calls += 1;
          if (calls > 1) move();
          return "t";
        },
      });
      const { bridge, pending, run, handOver } = tap(waiting);
      move = handOver;
      bridge.payOutcome = sheet;
      const { order } = await run();
      expect(ops()).toEqual(["POST /wallet/topups"]);
      expect(pending.get()).toEqual({ orderId: order.id, amountSantim: 5000 });
    },
  );

  it.each(["Back", "a hand-over"])(
    "%s during the create: no sheet, no order kept, the key kept for the same amount (Q3)",
    async (how) => {
      let move = () => {};
      const moving = createApiClient({
        baseUrl: MOCK_BASE_URL,
        getToken: () => "t",
        fetch: async (request) => {
          const response = await globalThis.fetch(request);
          move();
          return response;
        },
      });
      const { bridge, pending, key, run, handOver, leave } = tap(moving);
      move = how === "Back" ? leave : handOver;
      await expect(run()).rejects.toBeDefined();
      expect(bridge.calls.pay).toEqual([]);
      expect(pending.opening()).toEqual({ key, amountSantim: 5000 });
    },
  );

  it.each([
    ["no payload", { telebirrPayload: null }],
    ["another amount", { amountSantim: 20000 }],
    ["an id that can't be kept", { id: "order-1" }],
  ])("an order with %s opens no sheet, and the next tap is a new action", async (_, body) => {
    const { bridge, pending, run } = tap(answering(created(body)));
    await expect(run()).rejects.toBeDefined();
    expect(bridge.calls.pay).toEqual([]);
    expect(pending.record()).toBeNull();
  });

  // 0.12.1: only a 422 says this key can't go with this amount; a 409 may have recorded an order for it.
  it("a create refused 422 VALIDATION ends that action", async () => {
    const { pending, run } = tap(answering(() => problem(422, "VALIDATION")));
    await expect(run()).rejects.toBeDefined();
    expect(pending.record()).toBeNull();
  });

  it.each([
    [409, "BALANCE_CAP"],
    [409, "FLAG_OFF"],
    [409, "ON_BREAK"],
    [409, "EXCLUDED"],
    [409, "TOPUP_CLOSED_FINAL_PHASE"],
    [401, "UNAUTHENTICATED"],
    [403, "FORBIDDEN"],
    [403, "CONSENT_REQUIRED"],
    [429, "RATE_LIMITED"], // 0.5.0 limits other routes; the 0.7.0 draft this one too
    [500, "INTERNAL"],
    [502, "no body: a gateway"],
    [503, "INTERNAL with Retry-After: the contract's busy answer"],
  ] as const)("a create answered %s %s keeps its key (R19)", async (status, code) => {
    const answer = () => {
      if (status === 502) return new Response("", { status });
      if (status !== 503) return problem(status, code);
      return Response.json(
        { type: "about:blank", title: "busy", status, code: "INTERNAL" },
        { status, headers: { "Content-Type": "application/problem+json", "Retry-After": "1" } },
      );
    };
    const { pending, key, run } = tap(answering(answer));
    await expect(run()).rejects.toBeDefined();
    expect(pending.opening()).toEqual({ key, amountSantim: 5000 });
  });

  it("a refusal that lands after a hand-over leaves the key: the same person may be sending it now", async () => {
    let move = () => {};
    const refusing = answering(() => {
      move();
      return problem(409, "BALANCE_CAP");
    });
    const { pending, key, run, handOver } = tap(refusing);
    move = handOver;
    await expect(run()).rejects.toBeDefined();
    expect(pending.opening()).toEqual({ key, amountSantim: 5000 });
  });
});

describe("runTopup never waits on the server for good (F04d AC 3)", () => {
  const silent = (path: string) =>
    createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => "t",
      fetch: (request) =>
        `${request.method} ${request.url}`.includes(path)
          ? new Promise<Response>(() => {})
          : globalThis.fetch(request),
    });
  const base = () => ({
    bridge: createMockTelebirr(),
    key: newIdempotencyKey(),
    amountSantim: 5000,
    pending: keptOrders(),
    ...fast,
  });

  it("a create without an answer ends at the tap's deadline, its key kept", async () => {
    const options = base();
    const started = Date.now();
    await expect(
      runTopup({ ...options, api: silent("POST "), until: deadlineIn(50) }),
    ).rejects.toMatchObject({ problem: { code: "NETWORK" } });
    expect(Date.now() - started).toBeLessThan(1000);
    expect(options.pending.opening()).toEqual({ key: options.key, amountSantim: 5000 });
  });

  it.each(["success", "cancelled"] as const)(
    "a poll without an answer after a %s sheet ends at the polling's limit",
    async (sheet) => {
      const options = base();
      options.bridge.payOutcome = sheet;
      const started = Date.now();
      const result = await runTopup({ ...options, api: silent("GET "), maxWaitMs: 50 });
      expect(Date.now() - started).toBeLessThan(1000);
      expect(result.order.status).toBe("PENDING");
      // Still kept, except after a cancel (G3).
      expect(options.pending.get() !== null).toBe(sheet === "success");
    },
  );

  it("a poll that hangs doesn't use up the polling: the next one can say PAID (review Q3, P3)", async () => {
    mock.db.topupPendingPolls = 0;
    let gets = 0;
    const firstHangs = createApiClient({
      baseUrl: MOCK_BASE_URL,
      getToken: () => "t",
      fetch: (request) =>
        request.method === "GET" && ++gets === 1
          ? new Promise<Response>(() => {})
          : globalThis.fetch(request),
    });
    const options = { ...base(), maxWaitMs: 600, pollAnswerMs: 50 };
    const result = await runTopup({ ...options, api: firstHangs });
    expect(result.order.status).toBe("PAID");
    expect(gets).toBe(2);
  });

  it("the sheet's time doesn't come out of the polls': the limit starts when it closes", async () => {
    mock.db.topupPendingPolls = 2;
    const options = base();
    const now = Date.now();
    options.bridge.pay = async () => {
      vi.setSystemTime(now + 120_000);
      return "success";
    };
    vi.useFakeTimers({ toFake: ["Date"], now });
    try {
      // The deadline is monotonic (F27a): the sheet's wall-clock time can't reach it at all.
      const result = await runTopup({ ...options, api, until: deadlineIn(60_000) });
      expect(result.order.status).toBe("PAID");
    } finally {
      vi.useRealTimers();
    }
  });
});
