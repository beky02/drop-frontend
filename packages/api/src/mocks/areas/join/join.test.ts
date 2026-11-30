// F27a AC 2 (F25a's AC 2, moved): the join mock answers in drop-backend's order (contract 0.13.13): an existing
// registration and replays first, then FLAG_OFF → JOIN_CLOSED → EXCLUDED → ON_BREAK → ENTRY_FEE_ACK_REQUIRED →
// INSUFFICIENT_FUNDS → LIMIT_REACHED_DAILY → LIMIT_REACHED_MONTHLY; ON_BREAK and LIMIT_* only while safer play is on;
// the one-time tick's body, and `Me.entryFeeAcknowledged` once a join with it succeeds.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { idempotencyHeader, newIdempotencyKey } from "../../../idempotency";
import { toProblem, unwrap } from "../../../problem";
import { FIXTURE_IDS, MOCK_BASE_URL } from "../../index";
import { setupMockServer } from "../../node";

const NOW = new Date("2026-11-20T11:45:30.000Z");
const mock = setupMockServer({ now: () => NOW });
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => "mock-access-token" });
const { galaxy, lgTv } = FIXTURE_IDS;
const FUTURE = new Date(NOW.getTime() + 86_400_000).toISOString();
const PAST = new Date(NOW.getTime() - 86_400_000).toISOString();

async function join(dropId: string, acknowledge = false) {
  const result = await api.POST("/drops/{dropId}/registrations", {
    params: { path: { dropId }, header: idempotencyHeader(newIdempotencyKey()) },
    ...(acknowledge ? { body: { acknowledgeNonRefundable: true as const } } : {}),
  });
  return {
    status: result.response.status,
    code: result.error ? toProblem(result.error, result.response).code : null,
    problem: result.error ? toProblem(result.error, result.response) : null,
  };
}
const me = () => unwrap(api.GET("/me"));

describe("the join mock's check order (F27a)", () => {
  it("each code wins over the next, and lifting it gives the next one", async () => {
    const db = mock.db;
    const tv = db.drops[lgTv]!;
    const fee = tv.entryFeeSantim;
    // Every refusal at once.
    db.config.flags.paidBidding = false; // FLAG_OFF
    tv.registrationOpensAt = FUTURE; // JOIN_CLOSED
    db.config.flags.saferPlay = true;
    db.me.breakUntil = FUTURE; // ON_BREAK
    db.me.excludedUntil = FUTURE; // EXCLUDED
    db.me.entryFeeAcknowledged = false; // ENTRY_FEE_ACK_REQUIRED
    db.wallet.balanceSantim = fee - 1; // INSUFFICIENT_FUNDS
    db.me.limits.dailyLimitSantim = db.me.limits.todaySpentSantim + fee - 1; // LIMIT_REACHED_DAILY
    db.me.limits.monthlyLimitSantim = db.me.limits.monthSpentSantim + fee - 1; // LIMIT_REACHED_MONTHLY

    const steps: [code: string, lift: () => void][] = [
      ["FLAG_OFF", () => (db.config.flags.paidBidding = true)],
      ["JOIN_CLOSED", () => (tv.registrationOpensAt = PAST)],
      // 0.13.13 (B20a): the server checks EXCLUDED before ON_BREAK, and the contract now says so.
      ["EXCLUDED", () => (db.me.excludedUntil = null)],
      ["ON_BREAK", () => (db.me.breakUntil = null)],
      ["ENTRY_FEE_ACK_REQUIRED", () => {}], // lifted by the body from here on
      ["INSUFFICIENT_FUNDS", () => (db.wallet.balanceSantim = fee * 10)],
      ["LIMIT_REACHED_DAILY", () => (db.me.limits.dailyLimitSantim += fee)],
      ["LIMIT_REACHED_MONTHLY", () => (db.me.limits.monthlyLimitSantim += fee)],
    ];
    let acknowledge = false;
    for (const [code, lift] of steps) {
      const answer = await join(lgTv, acknowledge);
      expect(answer, code).toMatchObject({ status: 409, code });
      lift();
      if (code === "ENTRY_FEE_ACK_REQUIRED") acknowledge = true;
    }
    expect((await join(lgTv, true)).status).toBe(201);
  });

  it("ON_BREAK carries its end; INSUFFICIENT_FUNDS its shortfall", async () => {
    mock.db.config.flags.saferPlay = true;
    mock.db.me.breakUntil = FUTURE;
    expect((await join(lgTv)).problem).toMatchObject({ code: "ON_BREAK", breakUntil: FUTURE });
    mock.db.me.breakUntil = null;
    mock.db.wallet.balanceSantim = 100;
    const fee = mock.db.drops[lgTv]!.entryFeeSantim;
    expect((await join(lgTv)).problem).toMatchObject({
      code: "INSUFFICIENT_FUNDS",
      shortfallSantim: fee - 100,
    });
  });

  it("an existing registration answers 200 before every refusal", async () => {
    const db = mock.db;
    db.config.flags.paidBidding = false;
    db.drops[galaxy]!.status = "PAUSED";
    db.me.excludedUntil = FUTURE;
    db.me.entryFeeAcknowledged = false;
    db.wallet.balanceSantim = 0;
    expect(await join(galaxy)).toMatchObject({ status: 200, code: null });
  });

  it("while safer play is off, a break and spent limits are never answered (EXCLUDED is)", async () => {
    const db = mock.db;
    db.config.flags.saferPlay = false;
    db.me.breakUntil = FUTURE;
    db.me.limits.dailyLimitSantim = 0;
    db.me.limits.monthlyLimitSantim = 0;
    db.me.excludedUntil = FUTURE;
    expect((await join(lgTv)).code).toBe("EXCLUDED");
    db.me.excludedUntil = null;
    expect((await join(lgTv)).status).toBe(201);
  });

  it("a free entry is never FLAG_OFF", async () => {
    mock.db.config.flags.paidBidding = false;
    mock.db.drops[lgTv]!.entryFeeSantim = 0;
    mock.db.drops[lgTv]!.maxSpendSantim -= 1000;
    expect((await join(lgTv)).status).toBe(201);
  });
});

describe("the join's body (F27a, review C2)", () => {
  it.each([
    ["acknowledgeNonRefundable false", { acknowledgeNonRefundable: false }],
    ["an extra field", { acknowledgeNonRefundable: true, other: 1 }],
    ["a list", [true]],
  ])("%s is 422 VALIDATION, before every other answer, and records nothing", async (_, body) => {
    mock.db.me.entryFeeAcknowledged = false;
    mock.db.drops[lgTv]!.registrationOpensAt = FUTURE; // JOIN_CLOSED would come next
    const result = await fetch(`${MOCK_BASE_URL}/drops/${lgTv}/registrations`, {
      method: "POST",
      headers: {
        Authorization: "Bearer mock-access-token",
        "Content-Type": "application/json",
        "Idempotency-Key": newIdempotencyKey(),
      },
      body: JSON.stringify(body),
    });
    expect(result.status).toBe(422);
    expect((await result.json()).code).toBe("VALIDATION");
    expect((await me()).entryFeeAcknowledged).toBe(false);
  });

  it("a bad body on a drop that doesn't exist is 422, not 404 (0.13.18: a 422 before a 404; the sync review C5)", async () => {
    const result = await fetch(
      `${MOCK_BASE_URL}/drops/d0000000-0000-4000-8000-00000000dead/registrations`,
      {
        method: "POST",
        headers: {
          Authorization: "Bearer mock-access-token",
          "Content-Type": "application/json",
          "Idempotency-Key": newIdempotencyKey(),
        },
        body: JSON.stringify({ acknowledgeNonRefundable: false }),
      },
    );
    expect(result.status).toBe(422);
  });

  it("a retry with the same key gets the stored answer with the body or without it (the contract's join exception; C4)", async () => {
    mock.db.me.entryFeeAcknowledged = false;
    const key = newIdempotencyKey();
    const send = (acknowledge: boolean) =>
      api.POST("/drops/{dropId}/registrations", {
        params: { path: { dropId: lgTv }, header: idempotencyHeader(key) },
        ...(acknowledge ? { body: { acknowledgeNonRefundable: true as const } } : {}),
      });
    const first = await send(true);
    expect(first.response.status).toBe(201);
    const again = await send(false); // the same key, the body left out: the stored 201, not 422
    expect(again.response.status).toBe(201);
    expect(again.data).toEqual(first.data);
  });
});

describe("the one-time tick (F27a)", () => {
  it("unacknowledged: 409 without the body, 201 with it, then acknowledged for good", async () => {
    mock.db.me.entryFeeAcknowledged = false;
    expect((await join(lgTv)).code).toBe("ENTRY_FEE_ACK_REQUIRED");
    expect((await me()).entryFeeAcknowledged).toBe(false);
    expect((await join(lgTv, true)).status).toBe(201);
    expect((await me()).entryFeeAcknowledged).toBe(true);
  });

  it("a join with the body that is refused records nothing", async () => {
    mock.db.me.entryFeeAcknowledged = false;
    mock.db.wallet.balanceSantim = 0;
    expect((await join(lgTv, true)).code).toBe("INSUFFICIENT_FUNDS");
    expect((await me()).entryFeeAcknowledged).toBe(false);
  });

  it("an account that acknowledged joins without the body; one that hasn't is asked for the tick", async () => {
    mock.db.me.entryFeeAcknowledged = true;
    expect((await join(lgTv)).status).toBe(201);
    // Not acknowledged (0.13.18 makes the field required: no absent case left): the 409.
    mock.db.me.entryFeeAcknowledged = false;
    delete mock.db.myDrops[lgTv];
    expect((await join(lgTv)).code).toBe("ENTRY_FEE_ACK_REQUIRED");
  });
});

describe("Me.stats and Me.onboarding follow the registrations (0.13.29, B22e; F47)", () => {
  const leave = (dropId: string) =>
    api.DELETE("/drops/{dropId}/registrations", {
      params: { path: { dropId }, header: idempotencyHeader(newIdempotencyKey()) },
    });

  it("a first join counts and ticks onboarding; joining again (another key) counts nothing; leaving before the start takes it back", async () => {
    for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
    mock.db.me.stats = { dropsJoined: 0, wins: 0, monthWins: 0 };
    mock.db.me.onboarding = { dropJoined: false, checklistHidden: false };
    mock.db.drops[lgTv]!.entryFeeSantim = 0; // free entry: nothing spent, so it may leave
    expect((await join(lgTv)).status).toBe(201);
    expect((await me()).stats).toEqual({ dropsJoined: 1, wins: 0, monthWins: 0 });
    expect((await me()).onboarding).toEqual({ dropJoined: true, checklistHidden: false });
    // An existing registration answers 200: still one.
    expect((await join(lgTv)).status).toBe(200);
    expect((await me()).stats.dropsJoined).toBe(1);
    expect((await leave(lgTv)).response.status).toBe(204);
    expect((await me()).stats.dropsJoined).toBe(0);
    expect((await me()).onboarding.dropJoined).toBe(false);
  });

  it("a paid join counts too (the entry booked, then the count)", async () => {
    for (const id of Object.keys(mock.db.myDrops)) delete mock.db.myDrops[id];
    mock.db.me.stats = { dropsJoined: 0, wins: 0, monthWins: 0 };
    mock.db.me.entryFeeAcknowledged = true;
    expect(mock.db.drops[lgTv]!.entryFeeSantim).toBeGreaterThan(0);
    expect((await join(lgTv)).status).toBe(201);
    expect((await me()).stats.dropsJoined).toBe(1);
    expect((await me()).onboarding.dropJoined).toBe(true);
  });

  it("a refused join counts nothing", async () => {
    const before = (await me()).stats.dropsJoined;
    mock.db.wallet.balanceSantim = 0;
    expect((await join(lgTv, true)).code).toBe("INSUFFICIENT_FUNDS");
    expect((await me()).stats.dropsJoined).toBe(before);
  });
});

describe("MyDropState.maxBids (0.13.13, B20a)", () => {
  // Every sample ladder has 10 rungs: a shorter one proves maxBids is the drop's own ladder's length (review Q2).
  it("is the drop's own ladder length, before and after joining", async () => {
    const tv = mock.db.drops[lgTv]!;
    tv.ladderSantim = tv.ladderSantim.slice(0, 6);
    const mine = () =>
      unwrap(api.GET("/drops/{dropId}/me", { params: { path: { dropId: lgTv } } }));
    expect(await mine()).toMatchObject({ isRegistered: false, maxBids: 6 });
    expect((await join(lgTv, true)).status).toBe(201);
    expect(await mine()).toMatchObject({ isRegistered: true, maxBids: 6 });
  });
});
