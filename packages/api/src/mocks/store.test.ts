import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createApiClient } from "../client";
import { idempotencyHeader, newIdempotencyKey, type IdempotencyKey } from "../idempotency";
import { toProblem, unwrap } from "../problem";
import { FIXTURE_IDS, MOCK_BASE_URL, closeDrop, createMockApi } from "./index";
import { createHash } from "node:crypto";
import { mockHash } from "./chain";
import { setupMockServer } from "./node";

const NOW = new Date("2026-11-20T11:45:30.000Z");
const TOKEN = "mock-access-token-for-tests";
const mock = setupMockServer({ now: () => NOW });
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => TOKEN });
const anonymous = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null });
const { galaxy, lgTv, won, lost, noWinner } = FIXTURE_IDS;

const key = () => newIdempotencyKey();
const join = (dropId: string, k: IdempotencyKey) =>
  api.POST("/drops/{dropId}/registrations", {
    params: { path: { dropId }, header: idempotencyHeader(k) },
  });
const bid = (dropId: string, k: IdempotencyKey, expectedBidNumber: number, useFreeToken = false) =>
  api.POST("/drops/{dropId}/bids", {
    params: { path: { dropId }, header: idempotencyHeader(k) },
    body: { expectedBidNumber, useFreeToken },
  });
const wallet = () => unwrap(api.GET("/wallet"));
const myState = (dropId: string) =>
  unwrap(api.GET("/drops/{dropId}/me", { params: { path: { dropId } } }));
const topUp = (amountSantim: number, k = key()) =>
  api.POST("/wallet/topups", { params: { header: idempotencyHeader(k) }, body: { amountSantim } });
const poll = (orderId: string) =>
  unwrap(api.GET("/wallet/topups/{orderId}", { params: { path: { orderId } } }));
const codeOf = (result: { error?: unknown; response: Response }) =>
  toProblem(result.error, result.response).code;
const logOf = (op: string) => mock.log.filter((entry) => entry.op === op);
/** The sample's user is a phone account (phase 1: no telebirr KYC name), so a claim types the recipient's name. */
const RECIPIENT = "Selam Tesfaye";
const claim = (contactPhone: string, dropId: string = won) =>
  api.POST("/awards/{dropId}/claim", {
    params: { path: { dropId }, header: idempotencyHeader(key()) },
    body: { contactPhone, recipientName: RECIPIENT },
  });
const callback = (dropId: string = won) =>
  api.POST("/awards/{dropId}/callback", {
    params: { path: { dropId }, header: idempotencyHeader(key()) },
  });

describe("join", () => {
  it("takes the entry fee once: the same key replays 201 with the same body, a new key answers 200 already joined", async () => {
    const k = key();
    const first = await join(lgTv, k);
    expect(first.response.status).toBe(201);
    expect(first.data).toMatchObject({
      dropId: lgTv,
      entryFeeSantim: 1000,
      balanceAfterSantim: 7500,
    });

    const replay = await join(lgTv, k);
    expect(replay.response.status).toBe(201); // 0.3.0: the stored answer, status and body
    expect(replay.data).toEqual(first.data);

    const again = await join(lgTv, key());
    expect(again.response.status).toBe(200);
    expect(again.data).toMatchObject({
      balanceAfterSantim: 7500,
      registeredAt: first.data?.registeredAt,
    });

    expect((await wallet()).balanceSantim).toBe(7500);
    expect(mock.db.ledger.filter((row) => row.dropId === lgTv)).toHaveLength(1);
    expect(mock.db.drops[lgTv]?.registeredCount).toBe(2141);
    expect(await myState(lgTv)).toMatchObject({
      isRegistered: true,
      entryPaidSantim: 1000,
      bidsUsed: 0,
      spentSantim: 1000,
      nextBidNumber: 1,
      nextFeeSantim: 200,
      isLeader: false,
    });
    expect(logOf("POST /drops/{dropId}/registrations").map((entry) => entry.replayed)).toEqual([
      false,
      true,
      false,
    ]);
  });

  it("a refused join (INSUFFICIENT_FUNDS) isn't stored: after a top-up the same key joins (A4b)", async () => {
    mock.db.wallet.balanceSantim = 600; // A4b: balance ETB 6, entry ETB 10
    const k = key();
    const refused = await join(lgTv, k);
    expect(refused.response.status).toBe(409);
    expect(toProblem(refused.error, refused.response)).toMatchObject({
      code: "INSUFFICIENT_FUNDS",
      shortfallSantim: 400,
    });

    const order = await unwrap(topUp(10000));
    await poll(order.id); // PENDING
    expect(await poll(order.id)).toMatchObject({ status: "PAID", balanceAfterSantim: 10600 });

    const joined = await join(lgTv, k);
    expect(joined.response.status).toBe(201);
    expect(joined.data?.balanceAfterSantim).toBe(9600);
    expect(
      logOf("POST /drops/{dropId}/registrations").map((entry) => entry.idempotencyKey),
    ).toEqual([k, k]);
  });

  it("JOIN_CLOSED once joining has closed, and nothing is charged", async () => {
    const result = await join(noWinner, key());
    expect(result.response.status).toBe(409);
    expect(codeOf(result)).toBe("JOIN_CLOSED");
    expect((await wallet()).balanceSantim).toBe(8500);
  });
});

describe("bid", () => {
  it("charges the ladder fee for the bid number and makes Selam_42 the leader", async () => {
    const deadlineBefore = Date.parse(mock.db.drops[galaxy]!.deadlineAt!);
    const result = await bid(galaxy, key(), 5);
    expect(result.response.status).toBe(201);
    expect(result.data).toMatchObject({
      seq: 313,
      bidNumber: 5,
      feeSantim: 1000,
      paidWith: "BALANCE",
      balanceAfterSantim: 7500,
      acceptedAt: NOW.toISOString(),
      // Phase 3 (Hot) resets the clock to 1:00.
      deadlineAt: new Date(NOW.getTime() + 60_000).toISOString(),
    });
    expect(await myState(galaxy)).toMatchObject({
      bidsUsed: 5,
      spentSantim: 3800,
      nextBidNumber: 6,
      nextFeeSantim: 1500,
      isLeader: true,
    });
    expect((await wallet()).todaySpentSantim).toBe(3800);
    const log = await unwrap(
      api.GET("/drops/{dropId}/bids", {
        params: { path: { dropId: galaxy }, query: { afterSeq: 312 } },
      }),
    );
    expect(log.items).toEqual([
      {
        seq: 313,
        handle: "Selam_42",
        bidNumber: 5,
        acceptedAt: NOW.toISOString(),
        // 0.13.47: the Hot phase's minute after it; the time left on the deadline it found.
        resetS: 60,
        clockLeftMs: deadlineBefore - NOW.getTime(),
        prevHash: mockHash(312),
        hash: mockHash(313),
        phoneMask: null,
      },
    ]);
    expect(mock.db.ledger[0]).toMatchObject({
      type: "BID_DEBIT",
      amountSantim: -1000,
      balanceAfterSantim: 7500,
    });
  });

  it("the same key replays the accepted bid without charging again", async () => {
    const k = key();
    const first = await bid(galaxy, k, 5);
    const replay = await bid(galaxy, k, 5);
    expect(replay.response.status).toBe(201);
    expect(replay.data).toEqual(first.data);
    expect((await wallet()).balanceSantim).toBe(7500);
    expect(logOf("POST /drops/{dropId}/bids").map((entry) => entry.replayed)).toEqual([
      false,
      true,
    ]);
  });

  it("FEE_CHANGED when expectedBidNumber isn't the next one; nothing is charged", async () => {
    const result = await bid(galaxy, key(), 4);
    expect(codeOf(result)).toBe("FEE_CHANGED");
    expect((await wallet()).balanceSantim).toBe(8500);
  });

  it("ALREADY_LEADING after her own bid", async () => {
    await unwrap(bid(galaxy, key(), 5));
    expect(codeOf(await bid(galaxy, key(), 6))).toBe("ALREADY_LEADING");
  });

  it("NO_BIDS_LEFT after 10 bids", async () => {
    mock.db.myDrops[galaxy]!.bidsUsed = 10;
    expect(codeOf(await bid(galaxy, key(), 10))).toBe("NO_BIDS_LEFT");
  });

  // The mock models proposed contract request 018 ahead of 0.12.0 (which pays a usable token when asked): check this
  // again at the sync that lands 018 (review C1).
  it("every bid is paid from the balance, also with useFreeToken: true and tokens held (ADR-F09, request 018)", async () => {
    expect(mock.db.me.freeTokens).toBe(0); // no tokens granted (ADR-F09)
    mock.db.me.freeTokens = 2; // and one a test sets is never used
    const result = await unwrap(bid(galaxy, key(), 5, true));
    expect(result).toMatchObject({
      paidWith: "BALANCE",
      feeSantim: 1000,
      balanceAfterSantim: 7500,
    });
    expect(mock.db.me.freeTokens).toBe(2);
    expect(await myState(galaxy)).toMatchObject({ bidsUsed: 5, spentSantim: 3800 });
    expect(mock.db.ledger).toHaveLength(createMockApi({ now: () => NOW }).db.ledger.length + 1);
  });

  it("INSUFFICIENT_FUNDS with the shortfall when the balance is short (C9a: balance ETB 4, next bid ETB 10)", async () => {
    mock.db.wallet.balanceSantim = 400;
    const result = await bid(galaxy, key(), 5);
    expect(toProblem(result.error, result.response)).toMatchObject({
      code: "INSUFFICIENT_FUNDS",
      shortfallSantim: 600,
    });
  });

  it("NOT_LIVE before the start, NOT_REGISTERED in a drop she didn't join", async () => {
    await unwrap(join(lgTv, key()));
    expect(codeOf(await bid(lgTv, key(), 1))).toBe("NOT_LIVE");
    delete mock.db.myDrops[galaxy];
    expect(codeOf(await bid(galaxy, key(), 1))).toBe("NOT_REGISTERED");
  });
});

describe("top-up", () => {
  it("is PENDING until polled, then PAID credits the balance once, with a ledger row in the user's locale", async () => {
    mock.db.me.preferences.locale = "am";
    const order = await unwrap(topUp(10000));
    expect(order).toMatchObject({
      amountSantim: 10000,
      status: "PENDING",
      balanceAfterSantim: null,
    });
    expect(order.telebirrPayload).toBeTruthy();
    expect(await poll(order.id)).toMatchObject({ status: "PENDING", telebirrPayload: null });
    expect(await poll(order.id)).toMatchObject({ status: "PAID", balanceAfterSantim: 18500 });
    expect(await poll(order.id)).toMatchObject({ status: "PAID", balanceAfterSantim: 18500 });
    expect((await wallet()).balanceSantim).toBe(18500);
    const ledger = await unwrap(api.GET("/wallet/ledger"));
    expect(ledger.items[0]).toMatchObject({
      type: "TOPUP_CREDIT",
      amountSantim: 10000,
      balanceAfterSantim: 18500,
      label: "ሙሌት · telebirr",
    });
  });

  it("a FAILED payment never credits", async () => {
    mock.db.topupOutcome = "FAILED";
    const order = await unwrap(topUp(10000));
    await poll(order.id);
    expect(await poll(order.id)).toMatchObject({ status: "FAILED", balanceAfterSantim: null });
    expect((await wallet()).balanceSantim).toBe(8500);
  });

  it("BALANCE_CAP when the top-up would pass the cap", async () => {
    const result = await topUp(100000 - 8500 + 100);
    expect(result.response.status).toBe(409);
    expect(codeOf(result)).toBe("BALANCE_CAP");
  });
});

describe("guard", () => {
  it("a write without a valid Idempotency-Key is refused (422 VALIDATION) and changes nothing", async () => {
    for (const header of [undefined, "not-a-uuid"]) {
      const response = await fetch(`${MOCK_BASE_URL}/drops/${lgTv}/registrations`, {
        method: "POST",
        headers: header ? { "Idempotency-Key": header } : {},
      });
      expect(response.status).toBe(422);
      expect(response.headers.get("content-type")).toBe("application/problem+json");
      expect(await response.json()).toMatchObject({ code: "VALIDATION", status: 422 });
    }
    expect((await wallet()).balanceSantim).toBe(8500);
    expect(mock.db.myDrops[lgTv]).toBeUndefined();
  });
});

describe("request log", () => {
  it("records op, path, query, key, body, status and replays — and never the token", async () => {
    const k = key();
    await bid(galaxy, k, 5);
    await anonymous.GET("/drops", { params: { query: { status: "live" } } });
    expect(mock.log).toEqual([
      {
        op: "POST /drops/{dropId}/bids",
        method: "POST",
        path: `/drops/${galaxy}/bids`,
        query: {},
        idempotencyKey: k,
        authenticated: true,
        body: { expectedBidNumber: 5, useFreeToken: false },
        status: 201,
        replayed: false,
        scenario: null,
      },
      {
        op: "GET /drops",
        method: "GET",
        path: "/drops",
        query: { status: "live" },
        idempotencyKey: null,
        authenticated: false,
        body: null,
        status: 200,
        replayed: false,
        scenario: null,
      },
    ]);
    expect(JSON.stringify(mock.log)).not.toContain(TOKEN);
  });
});

describe("overrides", () => {
  it("an override answers until reset, changes nothing and is logged with its name", async () => {
    mock.use("bid:TOO_LATE");
    for (let i = 0; i < 2; i++) {
      const result = await bid(galaxy, key(), 5);
      expect(toProblem(result.error, result.response)).toMatchObject({
        code: "TOO_LATE",
        lateByMs: 400,
      });
    }
    expect((await wallet()).balanceSantim).toBe(8500);
    expect(
      logOf("POST /drops/{dropId}/bids").map((entry) => [entry.status, entry.scenario]),
    ).toEqual([
      [409, "bid:TOO_LATE"],
      [409, "bid:TOO_LATE"],
    ]);
    mock.reset();
    expect((await bid(galaxy, key(), 5)).response.status).toBe(201);
  });

  it("once: true answers once, then the mock server answers again", async () => {
    mock.use("wallet:NETWORK", { once: true });
    const first = await api.GET("/wallet").catch((error: unknown) => error);
    expect(toProblem(first).code).toBe("NETWORK");
    expect((await wallet()).balanceSantim).toBe(8500);
  });

  it("extras replace the default amounts", async () => {
    mock.use("join:INSUFFICIENT_FUNDS", { shortfallSantim: 900 });
    const result = await join(lgTv, key());
    expect(toProblem(result.error, result.response)).toMatchObject({
      code: "INSUFFICIENT_FUNDS",
      shortfallSantim: 900,
    });
  });
});

describe("state", () => {
  it("two mock APIs never share state, and reset() restores the sample data", () => {
    const a = createMockApi();
    const b = createMockApi();
    a.db.wallet.balanceSantim = 1;
    expect(b.db.wallet.balanceSantim).toBe(8500);
    a.reset();
    expect(a.db.wallet.balanceSantim).toBe(8500);
  });

  it("lowering a limit applies now; raising one waits 24 h (pending)", async () => {
    mock.db.config.flags.saferPlay = true; // written only with safer play on (0.13.23, B20c)
    const put = (dailyLimitSantim: number) =>
      unwrap(
        api.PUT("/me/limits", {
          params: { header: idempotencyHeader(key()) },
          body: { dailyLimitSantim },
        }),
      );
    expect(await put(20000)).toMatchObject({
      dailyLimitSantim: 20000,
      pendingDailyLimitSantim: null,
    });
    expect(await put(30000)).toMatchObject({
      dailyLimitSantim: 20000,
      pendingDailyLimitSantim: 30000,
      pendingEffectiveAt: new Date(NOW.getTime() + 24 * 3_600_000).toISOString(),
    });
  });

  it("a raise at or below the pending one keeps its time; a new raise restarts the shared wait", async () => {
    mock.db.config.flags.saferPlay = true; // written only with safer play on (0.13.23, B20c)
    const put = (body: { dailyLimitSantim?: number; monthlyLimitSantim?: number }) =>
      unwrap(api.PUT("/me/limits", { params: { header: idempotencyHeader(key()) }, body }));
    const inDay = new Date(NOW.getTime() + 24 * 3_600_000).toISOString();
    await put({ dailyLimitSantim: 20000, monthlyLimitSantim: 150000 });
    await put({ dailyLimitSantim: 30000 });
    // An hour has passed since that raise (the mock's clock stands still, so its time is moved back).
    const earlier = new Date(NOW.getTime() + 23 * 3_600_000).toISOString();
    mock.db.me.limits.pendingEffectiveAt = earlier;
    expect(await put({ dailyLimitSantim: 25000 })).toMatchObject({
      dailyLimitSantim: 20000,
      pendingDailyLimitSantim: 25000,
      pendingEffectiveAt: earlier,
    });
    expect(await put({ monthlyLimitSantim: 200000 })).toMatchObject({
      pendingDailyLimitSantim: 25000,
      pendingMonthlyLimitSantim: 200000,
      pendingEffectiveAt: inDay,
    });
  });

  it("a break never shortens the one already running", async () => {
    mock.db.config.flags.saferPlay = true; // written only with safer play on (0.13.23, B20c)
    const take = (duration: "24h" | "30d") =>
      unwrap(
        api.POST("/me/break", {
          params: { header: idempotencyHeader(key()) },
          body: { duration },
        }),
      );
    const month = (await take("30d")).breakUntil;
    expect(month).toBe(new Date(NOW.getTime() + 30 * 24 * 3_600_000).toISOString());
    expect((await take("24h")).breakUntil).toBe(month);
    expect(mock.db.me.breakUntil).toBe(month);
  });

  it("consent: a first-time user gets consentRequired until POST /me/consent", async () => {
    mock.db.me.consentVersion = null;
    const signIn = () =>
      unwrap(api.POST("/auth/telebirr", { body: { authCode: "test-auth-code" } }));
    expect((await signIn()).consentRequired).toBe(true);
    const consent = await api.POST("/me/consent", {
      params: { header: idempotencyHeader(key()) },
      body: { version: "2026-11-19", isAdult: true },
    });
    expect(consent.response.status).toBe(204);
    expect((await signIn()).consentRequired).toBe(false);
  });

  it("a break starts now and lasts the chosen duration", async () => {
    mock.db.config.flags.saferPlay = true; // written only with safer play on (0.13.23, B20c)
    const result = await unwrap(
      api.POST("/me/break", {
        params: { header: idempotencyHeader(key()) },
        body: { duration: "7d" },
      }),
    );
    expect(result.breakUntil).toBe(new Date(NOW.getTime() + 7 * 24 * 3_600_000).toISOString());
    expect((await unwrap(api.GET("/me"))).breakUntil).toBe(result.breakUntil);
  });

  it("the locale preference picks the language of the ledger labels", async () => {
    mock.db.me.preferences.locale = "am";
    await unwrap(
      api.PATCH("/me/preferences", {
        params: { header: idempotencyHeader(key()) },
        body: { locale: "en" },
      }),
    );
    const ledger = await unwrap(api.GET("/wallet/ledger"));
    expect(ledger.items.slice(0, 2).map((row) => row.label)).toEqual([
      "Bid #4 · Galaxy A17",
      "Bid #3 · Galaxy A17",
    ]);
    expect(ledger.items.at(-1)?.label).toBe("Top-up · telebirr");
  });
});

describe("lists and claims", () => {
  it("Home tabs: live, upcoming and results (newest first); isRegistered only when signed in", async () => {
    const tab = async (client: typeof api, status: "live" | "upcoming" | "results") =>
      (await unwrap(client.GET("/drops", { params: { query: { status } } }))).items;
    expect((await tab(api, "live")).map((d) => [d.id, d.isRegistered])).toEqual([[galaxy, true]]);
    expect((await tab(api, "upcoming")).map((d) => [d.id, d.isRegistered])).toEqual([
      [lgTv, false],
    ]);
    expect((await tab(api, "results")).map((d) => d.id)).toEqual([
      noWinner,
      FIXTURE_IDS.cancelled,
      lost,
      won,
    ]);
    expect((await tab(anonymous, "live"))[0]).not.toHaveProperty("isRegistered");
  });

  it("0.5.0: a postponed drop is listed under results (every final status), never under upcoming", async () => {
    mock.db.drops[lgTv]!.status = "POSTPONED";
    const upcoming = await unwrap(api.GET("/drops", { params: { query: { status: "upcoming" } } }));
    expect(upcoming.items.map((drop) => drop.id)).not.toContain(lgTv);
    const results = await unwrap(api.GET("/drops", { params: { query: { status: "results" } } }));
    expect(results.items.find((drop) => drop.id === lgTv)?.status).toBe("POSTPONED");
  });

  it("0.5.0: isLeader is false on a cancelled drop, even for its last bidder", async () => {
    mock.db.leaders[galaxy] = mock.db.me.handle;
    expect((await myState(galaxy)).isLeader).toBe(true);
    mock.db.drops[galaxy]!.status = "CANCELLED";
    expect((await myState(galaxy)).isLeader).toBe(false);
  });

  it("the winner confirms her details and asks for a call back; anyone else gets 403 FORBIDDEN", async () => {
    const claim = await unwrap(api.GET("/awards/{dropId}", { params: { path: { dropId: won } } }));
    expect(claim).toMatchObject({ status: "UNCLAIMED", recipientName: null, nameEditable: true });
    const confirmed = await unwrap(
      api.POST("/awards/{dropId}/claim", {
        params: { path: { dropId: won }, header: idempotencyHeader(key()) },
        body: { contactPhone: "+251911000042", recipientName: RECIPIENT },
      }),
    );
    expect(confirmed).toMatchObject({
      status: "DETAILS_CONFIRMED",
      contactPhone: "+251911000042",
      recipientName: RECIPIENT,
    });
    // 0.11.0: a call is already due, so "call me again" answers 200 with nothing changed.
    expect((await callback()).data?.status).toBe("DETAILS_CONFIRMED");

    const other = await api.GET("/awards/{dropId}", { params: { path: { dropId: lost } } });
    expect(other.response.status).toBe(403);
    expect(codeOf(other)).toBe("FORBIDDEN");
  });
});

describe("the close (F06h)", () => {
  const CLOSED_AT = new Date(NOW.getTime() - 5_000).toISOString();
  const tab = async (status: "live" | "results") =>
    (await unwrap(api.GET("/drops", { params: { query: { status } } }))).items.map((d) => d.id);
  const result = () =>
    unwrap(api.GET("/drops/{dropId}/result", { params: { path: { dropId: galaxy } } }));
  const award = () => api.GET("/awards/{dropId}", { params: { path: { dropId: galaxy } } });
  const close = (winnerHandle: string | null, totalBids = 7) =>
    closeDrop(mock.db, galaxy, {
      closedAt: CLOSED_AT,
      winnerHandle,
      totalBids,
      finalHash: mockHash(319),
    });

  it("closeDrop: the user's win is AWARDED with their result and a new unclaimed award; the drop moves to Results", async () => {
    // Selam_42 joined the live Galaxy A17 with 4 bids (ETB 10 + 2 + 3 + 5 + 8).
    close("Selam_42");
    expect(await result()).toEqual({
      dropId: galaxy,
      code: mock.db.drops[galaxy]!.code,
      status: "AWARDED",
      winnerHandle: "Selam_42",
      closedAt: CLOSED_AT,
      endedAt: CLOSED_AT, // 0.13.9: the close
      totalBids: 7,
      finalHash: mockHash(312), // the head of the mock's feed (review C1), as log.csv ends
      // 0.13.9: the feed's last row is Meron_19's (seq 312), not the winner's, so the winning bid is the close's own
      // (totalBids, the close time); the winner's bids and spend are the user's own; five handles bid in the feed.
      winningBid: { seq: 7, handle: "Selam_42", acceptedAt: CLOSED_AT },
      bidderCount: 5,
      winnerBidsUsed: 4,
      winnerSpentSantim: 2800,
      winnerPhoneMask: null, // she hasn't opted in
      cancelReason: null,
      refundedSantim: null,
      mine: { won: true, bidsUsed: 4, spentSantim: 2800 },
    });
    const claim = await unwrap(award());
    expect(claim).toMatchObject({
      dropId: galaxy,
      status: "UNCLAIMED",
      recipientName: null, // a phone account types it
      nameEditable: true,
      attempts: 0,
      claimDeadline: new Date(Date.parse(CLOSED_AT) + 14 * 24 * 3600_000).toISOString(),
    });
    const drop = await unwrap(api.GET("/drops/{dropId}", { params: { path: { dropId: galaxy } } }));
    expect(drop).toMatchObject({
      status: "AWARDED",
      winnerHandle: "Selam_42",
      deadlineAt: CLOSED_AT,
    });
    expect(await tab("live")).not.toContain(galaxy);
    expect((await tab("results"))[0]).toBe(galaxy); // the newest close first
    expect((await myState(galaxy)).nextBidNumber).toBeNull();
  });

  it("closeDrop: someone else won — mine has the user's bids and spend, and no award", async () => {
    close("Meron_19");
    expect(await result()).toMatchObject({
      status: "AWARDED",
      winnerHandle: "Meron_19",
      mine: { won: false, bidsUsed: 4, spentSantim: 2800 },
    });
    expect((await award()).response.status).toBe(403);
  });

  it("closeDrop: the result's finalHash is the head of the mock's chain, whatever the message carried (review C1)", async () => {
    closeDrop(mock.db, galaxy, {
      closedAt: CLOSED_AT,
      winnerHandle: "Meron_19",
      totalBids: 312,
      finalHash: "9f2c4e", // the demo panel's sample `closed`
    });
    expect((await result()).finalHash).toBe(mock.db.bids[galaxy]!.at(-1)!.hash); // log.csv's last row
  });

  it("closeDrop: the winner leads the closed drop — a user who led before isn't told they won (review C3)", async () => {
    mock.db.leaders[galaxy] = mock.db.me.handle;
    close("Meron_19");
    expect((await myState(galaxy)).isLeader).toBe(false);
    close("Selam_42");
    expect((await myState(galaxy)).isLeader).toBe(true);
  });

  it("closeDrop: a spectator's result has mine null; no bid at all is NO_WINNER", async () => {
    delete mock.db.myDrops[galaxy];
    close("Abel_77");
    expect((await result()).mine).toBeNull();
    close(null, 0);
    expect(await result()).toMatchObject({ status: "NO_WINNER", winnerHandle: null, mine: null });
    expect((await award()).response.status).toBe(403);
  });
});

describe("claim (0.11.0)", () => {
  const claimOf = () => mock.db.claims[won]!;

  it("403 FORBIDDEN for an unknown drop too, never 404: the answer doesn't say which", async () => {
    const unknown = "00000000-0000-4000-8000-000000000000";
    const answers = [
      await api.GET("/awards/{dropId}", { params: { path: { dropId: unknown } } }),
      await claim("+251911000042", unknown),
      await callback(unknown),
    ];
    expect(answers.map((a) => [a.response.status, codeOf(a)])).toEqual([
      [403, "FORBIDDEN"],
      [403, "FORBIDDEN"],
      [403, "FORBIDDEN"],
    ]);
  });

  it("the body is exact and the number is +2519… or +2517… in ASCII digits (422 VALIDATION, nothing changed)", async () => {
    const bodies: unknown[] = [
      // An unknown field (0.13.16 takes `recipientName` too: its rules are in awards/handlers.test.ts).
      { contactPhone: "+251911000042", nickname: "Someone Else" },
      { contactPhone: "+251811000042" },
      { contactPhone: "+25191100004" },
      { contactPhone: "+2519١١٠٠٠٠٤٢" }, // Arabic-Indic digits used to reach the server
      {},
    ];
    for (const body of bodies) {
      const answer = await api.POST("/awards/{dropId}/claim", {
        params: { path: { dropId: won }, header: idempotencyHeader(key()) },
        body: body as never,
      });
      expect([answer.response.status, codeOf(answer)], JSON.stringify(body)).toEqual([
        422,
        "VALIDATION",
      ]);
    }
    expect(claimOf()).toMatchObject({ status: "UNCLAIMED", recipientName: null });
  });

  it('from UNREACHABLE a number (new or the same) also asks for a call; so does "call me again" from CALLING', async () => {
    claimOf().status = "UNREACHABLE";
    expect((await claim(claimOf().contactPhone!)).data?.status).toBe("CALLBACK_REQUESTED");
    claimOf().status = "CALLING";
    expect((await callback()).data?.status).toBe("CALLBACK_REQUESTED");
    claimOf().status = "UNREACHABLE";
    expect((await callback()).data?.status).toBe("CALLBACK_REQUESTED");
  });

  it.each(["DELIVERY_AGREED", "OUT_FOR_DELIVERY", "DELIVERED", "FORFEITED"] as const)(
    "%s: both writes are 409 INVALID_STATE and nothing changes",
    async (status) => {
      claimOf().status = status;
      const before = claimOf().contactPhone;
      const answers = [await claim("+251711000042"), await callback()];
      expect(answers.map((a) => [a.response.status, codeOf(a)])).toEqual([
        [409, "INVALID_STATE"],
        [409, "INVALID_STATE"],
      ]);
      expect(claimOf()).toMatchObject({ status, contactPhone: before });
    },
  );

  it('"call me again" before the details are confirmed is 409 INVALID_STATE', async () => {
    const answer = await callback();
    expect([answer.response.status, codeOf(answer)]).toEqual([409, "INVALID_STATE"]);
    expect(claimOf().status).toBe("UNCLAIMED");
  });

  it("after claimDeadline both writes are 409 INVALID_STATE", async () => {
    claimOf().claimDeadline = NOW.toISOString();
    expect(codeOf(await claim("+251911000042"))).toBe("INVALID_STATE");
    claimOf().status = "UNREACHABLE";
    expect(codeOf(await callback())).toBe("INVALID_STATE");
    expect(claimOf().status).toBe("UNREACHABLE");
  });
});

/** A request the typed client wouldn't send: no key, a malformed body, an extra field. */
async function raw(method: string, path: string, init: { key?: string; body?: string } = {}) {
  const headers: Record<string, string> = {};
  if (init.key) headers["Idempotency-Key"] = init.key;
  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${MOCK_BASE_URL}${path}`, { method, headers, body: init.body });
  return { status: response.status, body: (await response.json()) as Record<string, unknown> };
}

describe("fairness reads (0.12.0)", () => {
  const daily = (date: string) =>
    api.GET("/public/hash/daily/{date}", { params: { path: { date } } });

  it("roots a day over its drops' final hashes as the contract says, and a day not over yet is 404", async () => {
    // D1 closed on 17 Nov in Addis; D4 closed today (20 Nov), which isn't published yet.
    const day = await unwrap(daily("2026-11-17"));
    expect(day.drops).toEqual([
      {
        dropId: FIXTURE_IDS.won,
        finalHash: mockHash(287), // D1's last bid (seq 287)
        status: "AWARDED",
        endedAt: "2026-11-17T12:37:30.000Z",
      },
    ]);
    expect(day.rootHash).toBe(createHash("sha256").update(mockHash(287)).digest("hex"));
    expect((await unwrap(daily("2026-11-16"))).rootHash).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
    const today = await daily("2026-11-20");
    expect(toProblem(today.error, today.response).code).toBe("NOT_FOUND");
  });

  it("a live drop has no result yet: 409 INVALID_STATE", async () => {
    const answer = await api.GET("/drops/{dropId}/result", {
      params: { path: { dropId: FIXTURE_IDS.galaxy } },
    });
    expect(answer.response.status).toBe(409);
    expect(toProblem(answer.error, answer.response).code).toBe("INVALID_STATE");
  });

  it("each bid row links to the one before it", async () => {
    const { items } = await unwrap(
      api.GET("/drops/{dropId}/bids", { params: { path: { dropId: FIXTURE_IDS.galaxy } } }),
    );
    for (const [i, bid] of items.entries()) {
      if (i > 0) expect(bid.prevHash).toBe(items[i - 1]!.hash);
    }
    expect(items.find((bid) => bid.handle === "Selam_42")?.bidNumber).toBe(4);
  });

  // F10b D10: an ended drop's log is its result's, as 0.12.0 says (the last row's hash is the final hash).
  const fullLog = async (dropId: string) => {
    const rows: {
      seq: number;
      handle: string;
      bidNumber: number;
      hash: string;
      prevHash: string;
    }[] = [];
    for (;;) {
      const { items } = await unwrap(
        anonymous.GET("/drops/{dropId}/bids", {
          params: { path: { dropId }, query: { afterSeq: rows.at(-1)?.seq ?? 0, limit: 500 } },
        }),
      );
      rows.push(...items);
      if (items.length < 500) return rows;
    }
  };
  const resultOf = (dropId: string) =>
    unwrap(anonymous.GET("/drops/{dropId}/result", { params: { path: { dropId } } }));

  it.each([
    ["D1", won, "Selam_42"],
    ["D2", lost, "Abel_77"],
  ])(
    "%s's log has its total bids, ends with its winner and its final hash",
    async (_, dropId, winner) => {
      const [log, result] = await Promise.all([fullLog(dropId), resultOf(dropId)]);
      expect(log).toHaveLength(result.totalBids);
      expect(log.map((bid) => bid.seq)).toEqual(log.map((_, i) => i + 1));
      expect(log.at(-1)?.handle).toBe(winner);
      expect(log.at(-1)?.hash).toBe(result.finalHash);
      for (const [i, bid] of log.entries()) if (i > 0) expect(bid.prevHash).toBe(log[i - 1]!.hash);
      // Each bidder's bids are numbered 1, 2, 3 … and at most 10 (the verifier's rule).
      const byHandle = new Map<string, number[]>();
      for (const bid of log)
        byHandle.set(bid.handle, [...(byHandle.get(bid.handle) ?? []), bid.bidNumber]);
      for (const numbers of byHandle.values()) {
        expect(numbers).toEqual(numbers.map((_, i) => i + 1));
        expect(numbers.length).toBeLessThanOrEqual(10);
      }
    },
  );

  it("Selam_42's own bids in D1 and D2 are as many as her result says", async () => {
    for (const dropId of [won, lost]) {
      const log = await fullLog(dropId);
      const mine = (
        await unwrap(api.GET("/drops/{dropId}/result", { params: { path: { dropId } } }))
      ).mine;
      expect(log.filter((bid) => bid.handle === "Selam_42")).toHaveLength(mine?.bidsUsed ?? -1);
    }
  });

  it("D3, cancelled after its start: no closedAt, and a chain whose head is its last bid (0.12.0)", async () => {
    const result = await resultOf(FIXTURE_IDS.cancelled);
    expect(result.closedAt).toBeNull();
    const log = await fullLog(FIXTURE_IDS.cancelled);
    expect(log).toHaveLength(result.totalBids);
    expect(result.finalHash).toBe(log.at(-1)?.hash);
  });

  it("log.csv: the genesis row, then every bid; a drop that ended with no bids has the genesis alone; none before the end (0.13.17)", async () => {
    const csv = async (dropId: string) =>
      (await fetch(`${MOCK_BASE_URL}/public/drops/${dropId}/log.csv`)).text();
    const d2 = (await csv(lost)).trimEnd().split("\r\n");
    expect(d2[0]).toBe("seq,handle,bid_number,accepted_at,prev_hash,hash");
    expect(d2[1]).toBe(`0,,,,,${mockHash(0)}`);
    expect(d2).toHaveLength(2 + 412);
    const d4 = (await csv(noWinner)).trimEnd().split("\r\n");
    expect(d4).toEqual([
      "seq,handle,bid_number,accepted_at,prev_hash,hash",
      `0,,,,,${(await resultOf(noWinner)).finalHash}`,
    ]);
    // Scheduled, live or paused: no log until the end (0.13.17: 409 INVALID_STATE).
    for (const running of [lgTv, galaxy]) {
      const answer = await fetch(`${MOCK_BASE_URL}/public/drops/${running}/log.csv`);
      expect([answer.status, ((await answer.json()) as { code: string }).code]).toEqual([
        409,
        "INVALID_STATE",
      ]);
    }
  });
});

describe("clock", () => {
  // The default clock, created at import time like the README's setup: the sample data must still be built at
  // the clock of the test that reads it (fake timers), not when the mock was created or reset.
  const live = createMockApi();
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-20T12:00:00.000Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
    live.reset();
  });

  it.each([1, 2])("test %i: the live Galaxy A17 has 0:47 left at the test's clock", () => {
    expect(Date.parse(live.db.drops[galaxy]?.deadlineAt ?? "") - Date.now()).toBe(47_000);
  });
});

describe("lost answers", () => {
  it("join:LOST joins on the server but loses the answer; the retry with the same key gets the replay", async () => {
    mock.use("join:LOST", { once: true });
    const k = key();
    const lostAnswer = await join(lgTv, k).catch((error: unknown) => error);
    expect(toProblem(lostAnswer).code).toBe("NETWORK");
    expect((await wallet()).balanceSantim).toBe(7500); // the server did take the fee

    const retry = await join(lgTv, k);
    expect(retry.response.status).toBe(201); // the stored answer as it was
    expect(retry.data?.balanceAfterSantim).toBe(7500);
    expect((await wallet()).balanceSantim).toBe(7500);
    expect(mock.db.ledger.filter((row) => row.dropId === lgTv)).toHaveLength(1);
    expect(
      logOf("POST /drops/{dropId}/registrations").map((e) => [e.status, e.replayed, e.scenario]),
    ).toEqual([
      [201, false, "join:LOST"],
      [201, true, null],
    ]);
  });
});

describe("money inputs", () => {
  it("amounts must be integer santim within the contract's range (422 VALIDATION), and nothing moves", async () => {
    const cases: [string, string, unknown][] = [
      ["POST", "/wallet/topups", { amountSantim: 1998.9999999999998 }],
      ["POST", "/wallet/topups", { amountSantim: 50 }],
      ["POST", "/wallet/topups", { amountSantim: 100001 }],
      ["PUT", "/me/limits", { dailyLimitSantim: -1 }],
      ["PUT", "/me/limits", { monthlyLimitSantim: 100.5 }],
      // The maximums are the defaults (contract PUT /me/limits): ETB 300 a day, ETB 2,000 a month.
      ["PUT", "/me/limits", { dailyLimitSantim: 30001 }],
      ["PUT", "/me/limits", { monthlyLimitSantim: 200001 }],
      // The body is exact: at least one limit, nothing else (minProperties 1, additionalProperties false).
      ["PUT", "/me/limits", {}],
      ["PUT", "/me/limits", { dailyLimitSantim: 10000, weeklyLimitSantim: 5000 }],
    ];
    for (const [method, path, body] of cases) {
      const result = await raw(method, path, { key: key(), body: JSON.stringify(body) });
      expect([path, result.status, result.body.code]).toEqual([path, 422, "VALIDATION"]);
    }
    expect(mock.db.topups).toEqual({});
    expect(mock.db.wallet.balanceSantim).toBe(8500);
    expect(mock.db.me.limits).toMatchObject({
      dailyLimitSantim: 30000,
      monthlyLimitSantim: 200000,
    });
  });

  it("an unreadable JSON body is 422 VALIDATION, and GET /drops needs a known tab", async () => {
    expect((await raw("POST", "/wallet/topups", { key: key(), body: "{" })).status).toBe(422);
    expect((await raw("GET", "/drops")).body.code).toBe("VALIDATION");
    expect((await raw("GET", "/drops?status=Live")).body.code).toBe("VALIDATION");
    expect(mock.log.map((entry) => entry.status)).toEqual([422, 422, 422]);
  });

  it("the balance cap counts top-ups that are still pending, and so does topupRoomSantim (0.8.0)", async () => {
    expect((await wallet()).topupRoomSantim).toBe(91500);
    expect((await topUp(50000)).response.status).toBe(201);
    expect((await wallet()).topupRoomSantim).toBe(41500);
    const second = await topUp(50000); // 8500 + 50000 + 50000 > 100000
    expect(second.response.status).toBe(409);
    expect(codeOf(second)).toBe("BALANCE_CAP");
  });

  it("topupRoomSantim leaves out paid top-ups that wait for room, and never goes below 0", async () => {
    mock.db.wallet.waitingTopupSantim = 1500;
    expect(await wallet()).toMatchObject({ waitingTopupSantim: 1500, topupRoomSantim: 90000 });
    mock.db.wallet.balanceSantim = 120000; // refunds can push the balance above the cap
    expect((await wallet()).topupRoomSantim).toBe(0);
  });
});

describe("idempotency", () => {
  it("a bid's first decision is final (0.4.0): a refused bid's key replays the same 409 even after a top-up", async () => {
    mock.db.wallet.balanceSantim = 400; // ETB 4, next bid ETB 10
    const k = key();
    const first = await bid(galaxy, k, 5);
    expect([first.response.status, codeOf(first)]).toEqual([409, "INSUFFICIENT_FUNDS"]);
    mock.db.wallet.balanceSantim = 8500; // topped up meanwhile
    const retry = await bid(galaxy, k, 5);
    expect([retry.response.status, codeOf(retry)]).toEqual([409, "INSUFFICIENT_FUNDS"]);
    expect(retry.error).toEqual(first.error); // the stored body, as it was
    expect(mock.db.wallet.balanceSantim).toBe(8500); // nothing booked
    expect(logOf("POST /drops/{dropId}/bids").map((entry) => entry.replayed)).toEqual([
      false,
      true,
    ]);
    // A new tap is a new decision.
    expect((await bid(galaxy, key(), 5)).response.status).toBe(201);
  });

  it("a bid's 429 is never stored: the same key is decided again", async () => {
    mock.use("bid:RATE_LIMITED", { once: true });
    const k = key();
    expect((await bid(galaxy, k, 5)).response.status).toBe(429);
    expect((await bid(galaxy, k, 5)).response.status).toBe(201);
  });

  it("other writes still store only a 2xx: a refused join stays retryable with its key (A4b)", async () => {
    mock.db.wallet.balanceSantim = 600;
    const k = key();
    expect(codeOf(await join(lgTv, k))).toBe("INSUFFICIENT_FUNDS");
    mock.db.wallet.balanceSantim = 8500;
    expect((await join(lgTv, k)).response.status).toBe(201);
  });

  it("two in-flight requests with one key make one order; the second gets the first one's answer", async () => {
    const k = key();
    const [a, b] = await Promise.all([topUp(10000, k), topUp(10000, k)]);
    expect(b.data?.id).toBe(a.data?.id);
    expect(Object.keys(mock.db.topups)).toHaveLength(1);
    expect(logOf("POST /wallet/topups").map((entry) => entry.replayed)).toEqual([false, true]);
  });

  it("the same key with a different body is refused (422 VALIDATION) and changes nothing", async () => {
    const k = key();
    expect((await bid(galaxy, k, 5)).response.status).toBe(201);
    const reused = await bid(galaxy, k, 6);
    expect(reused.response.status).toBe(422);
    expect(codeOf(reused)).toBe("VALIDATION");
    expect((await wallet()).balanceSantim).toBe(7500);
    expect((await myState(galaxy)).bidsUsed).toBe(5);
  });

  it("an override on a write still refuses a missing key", async () => {
    mock.use("join:INSUFFICIENT_FUNDS");
    const result = await raw("POST", `/drops/${lgTv}/registrations`);
    expect([result.status, result.body.code]).toEqual([422, "VALIDATION"]);
  });

  it("leaving is refused once registration has closed (JOIN_CLOSED), then after any payment (CANNOT_LEAVE_PAID)", async () => {
    const leave = (dropId: string) =>
      api.DELETE("/drops/{dropId}/registrations", {
        params: { path: { dropId }, header: idempotencyHeader(key()) },
      });
    // drop-backend checks closed first: the live drop answers JOIN_CLOSED although its entry was paid.
    expect(codeOf(await leave(galaxy))).toBe("JOIN_CLOSED");
    expect(mock.db.myDrops[galaxy]?.bidsUsed).toBe(4);
    // Free entry, but money spent in the drop all the same: the registration stays.
    mock.db.drops[lgTv]!.entryFeeSantim = 0;
    await join(lgTv, key());
    mock.db.myDrops[lgTv]!.spentSantim = 200;
    expect(codeOf(await leave(lgTv))).toBe("CANNOT_LEAVE_PAID");
    expect(mock.db.myDrops[lgTv]).toBeDefined();
  });
});

describe("overrides on state", () => {
  it("join:INSUFFICIENT_FUNDS takes its shortfall from the balance when it is short, else the design's ETB 4", async () => {
    mock.use("join:INSUFFICIENT_FUNDS");
    const problemOf = async () => {
      const result = await join(lgTv, key());
      return toProblem(result.error, result.response);
    };
    expect(await problemOf()).toMatchObject({ code: "INSUFFICIENT_FUNDS", shortfallSantim: 400 });
    mock.db.wallet.balanceSantim = 700;
    expect(await problemOf()).toMatchObject({ code: "INSUFFICIENT_FUNDS", shortfallSantim: 300 });
  });

  it("scenario options are checked at runtime: sessionStorage and window.__dropMocks bypass the types", () => {
    const bad: [string, Record<string, unknown>][] = [
      ["drop:NOT_FOUND", { code: "GONE" }],
      ["drop:NOT_FOUND", { status: 200 }],
      ["drop:NOT_FOUND", { phone: "+251911000000" }],
      ["drop:NOT_FOUND", { detail: 7 }],
      ["drop:NOT_FOUND", { once: "yes" }],
      ["join:INSUFFICIENT_FUNDS", { shortfallSantim: 4.5 }],
      ["join:INSUFFICIENT_FUNDS", { shortfallSantim: -1 }],
      ["bid:TOO_LATE", { lateByMs: "400" }],
      ["join:ON_BREAK", { breakUntil: "tomorrow" }],
    ];
    for (const [name, options] of bad) {
      expect(() => mock.use(name as never, options as never), JSON.stringify(options)).toThrow(
        /option/,
      );
    }
    expect(() =>
      mock.use("join:ON_BREAK", {
        breakUntil: "2026-11-21T11:45:30.000Z",
        detail: "x",
        once: true,
      }),
    ).not.toThrow();
  });

  it("an extra that belongs to another code is refused", () => {
    expect(() => mock.use("bid:TOO_LATE", { shortfallSantim: 100 })).toThrow(/shortfallSantim/);
    expect(() => mock.use("join:INSUFFICIENT_FUNDS", { lateByMs: 1 })).toThrow(/lateByMs/);
  });
});

describe("privacy", () => {
  it("the log keeps no credentials and no full phone number", async () => {
    await api.POST("/auth/telebirr", { body: { authCode: "secret-auth-code" } });
    await api.POST("/auth/refresh", { body: { refreshToken: "secret-refresh-token" } });
    await api.POST("/awards/{dropId}/claim", {
      params: { path: { dropId: won }, header: idempotencyHeader(key()) },
      body: { contactPhone: "+251911000042" },
    });
    const logged = JSON.stringify(mock.log);
    for (const secret of ["secret-auth-code", "secret-refresh-token", "+251911000042"]) {
      expect(logged).not.toContain(secret);
    }
    expect(mock.log.map((entry) => entry.body)).toEqual([
      { authCode: "[redacted]" },
      { refreshToken: "[redacted]" },
      { contactPhone: "+251 9•• ••• •42" },
    ]);
  });

  it("a claim needs a session: anonymous callers get 403 FORBIDDEN", async () => {
    expect(
      codeOf(await anonymous.GET("/awards/{dropId}", { params: { path: { dropId: won } } })),
    ).toBe("FORBIDDEN");
    const claim = await anonymous.POST("/awards/{dropId}/claim", {
      params: { path: { dropId: won }, header: idempotencyHeader(key()) },
      body: { contactPhone: "+251911000042" },
    });
    expect(claim.response.status).toBe(403);
    expect(mock.db.claims[won]?.status).toBe("UNCLAIMED");
  });

  it("PATCH /me/preferences takes only the contract's fields: an unknown one is a 422 and nothing changes (bodies are exact)", async () => {
    const before = mock.db.me.preferences.smsReminders;
    const result = await raw("PATCH", "/me/preferences", {
      key: key(),
      body: JSON.stringify({ smsReminders: !before, bogus: 1 }),
    });
    expect(result.status).toBe(422);
    expect(mock.db.me.preferences).not.toHaveProperty("bogus");
    expect(mock.db.me.preferences.smsReminders).toBe(before);
  });
});

describe("unhandled requests", () => {
  it("a request no handler answers is recorded, and reset() fails the test", async () => {
    const outcome = await fetch("https://api.drop.test/v2/me").catch((error: unknown) => error);
    expect(outcome).toBeInstanceOf(Error);
    expect(mock.unhandled).toEqual(["GET https://api.drop.test/v2/me"]);
    expect(() => mock.reset()).toThrow(/api\.drop\.test\/v2\/me/);
    expect(mock.unhandled).toEqual([]);
  });
});

describe("the result's 0.13.9 fields (F23b)", () => {
  const { cancelled } = FIXTURE_IDS;
  const read = (dropId: string, client = api) =>
    unwrap(client.GET("/drops/{dropId}/result", { params: { path: { dropId } } }));

  it("winnerPhoneMask follows the winner's current choice: hidden until the user opts in, hidden again at once", async () => {
    expect((await read(won)).winnerPhoneMask).toBeNull(); // Selam_42 won D1 and hasn't opted in
    mock.db.me.preferences.showMaskedPhone = true;
    expect((await read(won)).winnerPhoneMask).toBe(mock.db.me.phoneMasked);
    expect((await read(won, anonymous)).winnerPhoneMask).toBe(mock.db.me.phoneMasked); // public, as on a bid
    mock.db.me.preferences.showMaskedPhone = false;
    expect((await read(won)).winnerPhoneMask).toBeNull();
    // Someone else's win, and no winner: null (the sample winners didn't opt in).
    expect((await read(lost)).winnerPhoneMask).toBeNull();
    expect((await read(noWinner)).winnerPhoneMask).toBeNull();
  });

  it("a close won by someone who opted in carries their mask, their bids and spend from the feed and the ladder", async () => {
    const feed = mock.db.bids[galaxy]!;
    const last = feed.at(-1)!;
    const drop = mock.db.drops[galaxy]!;
    closeDrop(mock.db, galaxy, {
      closedAt: last.acceptedAt,
      winnerHandle: last.handle,
      totalBids: last.seq,
      finalHash: last.hash,
    });
    // The feed's last row is Meron_19's (seq 312), who opted in and bid 3 times: ETB 10 + 2 + 3 + 5.
    expect(last).toMatchObject({ seq: 312, handle: "Meron_19" });
    expect(drop.entryFeeSantim).toBe(1000);
    expect(await read(galaxy)).toMatchObject({
      endedAt: last.acceptedAt,
      winningBid: { seq: 312, handle: "Meron_19", acceptedAt: last.acceptedAt },
      winnerBidsUsed: 3,
      winnerSpentSantim: 2000,
      winnerPhoneMask: "+251 9•• ••• •19",
      bidderCount: 5,
    });
  });

  it("the user's win follows their opt-in after a rename too, on the result and the winners list (review Q5)", async () => {
    const listed = async () =>
      (await unwrap(api.GET("/winners"))).items.find((row) => row.dropId === won)?.winnerPhoneMask;
    mock.db.me.handle = "Selam_43"; // a rename (0.13.8): the result keeps the handle its bids were hashed with
    mock.db.me.preferences.showMaskedPhone = true;
    expect((await read(won)).winnerPhoneMask).toBe(mock.db.me.phoneMasked);
    expect(await listed()).toBe(mock.db.me.phoneMasked);
    mock.db.me.preferences.showMaskedPhone = false;
    expect((await read(won)).winnerPhoneMask).toBeNull();
    expect(await listed()).toBeNull();
  });

  it("a NO_WINNER close has no winning bid, no winner's numbers and no mask", async () => {
    closeDrop(mock.db, galaxy, {
      closedAt: NOW.toISOString(),
      winnerHandle: null,
      totalBids: 0,
      finalHash: mockHash(0),
    });
    expect(await read(galaxy)).toMatchObject({
      winningBid: null,
      winnerBidsUsed: null,
      winnerSpentSantim: null,
      winnerPhoneMask: null,
      bidderCount: 0,
    });
  });

  it("the daily root lists a drop cancelled after its start on the day of its endedAt (request 017)", async () => {
    const result = mock.db.results[cancelled]!;
    const day = new Date(Date.parse(result.endedAt!) + 3 * 3600_000).toISOString().slice(0, 10);
    const root = await unwrap(
      anonymous.GET("/public/hash/daily/{date}", { params: { path: { date: day } } }),
    );
    expect(root.drops).toContainEqual({
      dropId: cancelled,
      finalHash: result.finalHash,
      status: "CANCELLED",
      endedAt: result.endedAt,
    });
  });
});
