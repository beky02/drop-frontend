// The me area on the mock (F26a): GET /me/drops from what the user joined, and hiding Home's Get started.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { idempotencyHeader, newIdempotencyKey } from "../../../idempotency";
import { unwrap } from "../../../problem";
import { FIXTURE_IDS, MOCK_BASE_URL, createMockApi } from "../../index";
import { setupMockServer } from "../../node";
import { dropCode } from "../drops/fixtures";
import { ETB, LADDER } from "../sample";
import { applyMockUser, checkMockUser } from "./store";

const mock = setupMockServer({ now: () => new Date("2026-11-20T11:45:30.000Z") });
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({
  baseUrl: MOCK_BASE_URL,
  getToken: () => "mock-access-token-for-tests",
});
const { galaxy, lgTv, won, lost } = FIXTURE_IDS;

describe("GET /me/drops (mock)", () => {
  it("active: the joined live drop with the server's numbers (outbid: bids used, the next fee, the leader)", async () => {
    const { items } = await unwrap(api.GET("/me/drops", { params: { query: { tab: "active" } } }));
    expect(items.map((row) => row.dropId)).toEqual([galaxy]);
    const [row] = items;
    expect(row!.mine).toMatchObject({
      bidsUsed: 4,
      isLeader: false,
      nextFeeSantim: LADDER[4],
      maxBids: 10,
    });
    expect(row!.leaderHandle).not.toBeNull();
    expect(row!.leaderHandle).not.toBe(mock.db.me.handle);
    expect(row!.outcome).toBeNull();
  });

  it("live first, then the soonest start: a joined upcoming drop comes after the live one", async () => {
    mock.db.myDrops[lgTv] = {
      registeredAt: "2026-11-20T10:00:00.000Z",
      entryPaidSantim: ETB(10),
      bidsUsed: 0,
      spentSantim: ETB(10),
    };
    // Late to start (still SCHEDULED an hour after its start time): live comes first all the same.
    mock.db.drops[lgTv]!.startAt = "2026-11-20T10:45:30.000Z";
    const { items } = await unwrap(api.GET("/me/drops", { params: { query: { tab: "active" } } }));
    expect(items.map((row) => [row.dropId, row.status])).toEqual([
      [galaxy, "LIVE"],
      [lgTv, "SCHEDULED"],
    ]);
  });

  it("leading: isLeader from the drop's leader", async () => {
    mock.db.leaders[galaxy] = mock.db.me.handle;
    const { items } = await unwrap(api.GET("/me/drops", { params: { query: { tab: "active" } } }));
    expect(items[0]!.mine.isLeader).toBe(true);
  });

  it("finished: the ended drops with their outcome, the latest close first", async () => {
    const { items } = await unwrap(
      api.GET("/me/drops", { params: { query: { tab: "finished" } } }),
    );
    const ids = items.map((row) => row.dropId);
    expect(ids.indexOf(lost)).toBeLessThan(ids.indexOf(won));
    expect(items.find((row) => row.dropId === won)!.outcome).toMatchObject({ won: true });
    expect(items.find((row) => row.dropId === lost)!.outcome).toMatchObject({ won: false });
  });
});

describe("GET /me/drops' tab (mock)", () => {
  it("anything but active or finished is VALIDATION (the contract's 422)", async () => {
    const answer = await api.GET("/me/drops", { params: { query: { tab: "all" as "active" } } });
    expect(answer.response.status).toBe(422);
  });
});

describe("Me.stats and Me.onboarding as the server serves them (0.13.29, B22e; F47b)", () => {
  it("GET /me's onboarding.dropJoined is `stats.dropsJoined` > 0 at the answer, whatever was stored (review Q3)", async () => {
    mock.db.me.onboarding = { dropJoined: false, checklistHidden: false };
    mock.db.me.stats = { ...mock.db.me.stats, dropsJoined: 2 };
    expect((await unwrap(api.GET("/me"))).onboarding).toEqual({
      dropJoined: true,
      checklistHidden: false,
    });
    mock.db.me.onboarding = { dropJoined: true, checklistHidden: true };
    mock.db.me.stats = { dropsJoined: 0, wins: 0, monthWins: 0 };
    mock.db.me.preferences.homeChecklistHidden = true;
    expect((await unwrap(api.GET("/me"))).onboarding).toEqual({
      dropJoined: false,
      checklistHidden: true,
    });
  });

  it("GET /me's onboarding.checklistHidden is the preference at the answer, whatever was stored (review C3)", async () => {
    mock.db.me.onboarding = { dropJoined: true, checklistHidden: true };
    mock.db.me.preferences.homeChecklistHidden = false;
    const me = await unwrap(api.GET("/me"));
    expect(me.onboarding.checklistHidden).toBe(false);
    expect(me.onboarding.checklistHidden).toBe(me.preferences.homeChecklistHidden);
  });

  it("a /me without onboarding (an API before 0.13.29, a test's deploy) stays without it", async () => {
    delete (mock.db.me as Partial<typeof mock.db.me>).onboarding;
    expect((await unwrap(api.GET("/me"))).onboarding).toBeUndefined();
  });

  it.each([
    // The won drop closed 3 days before the sample's now, 52 min after the hour (drops/fixtures.ts).
    ["mid-month: the win closed this Addis month", "2026-11-20T12:00:00.000Z", 1],
    ["early in the month: the win closed last month", "2026-12-02T10:00:00.000Z", 0],
    // Where Addis (UTC+3) and UTC disagree (review S1): 22:00 UTC on 30 Nov is 01:00 on 1 Dec in Addis, and the win
    // closed at 22:52 UTC on 27 Nov (28 Nov in Addis): last month in Addis, this month in UTC.
    [
      "30 Nov 22:00 UTC, already 1 Dec in Addis: the win closed last month there",
      "2026-11-30T22:00:00.000Z",
      0,
    ],
    // The win closed at 22:52 UTC on 30 Nov, 1 Dec in Addis: this month there, last month in UTC.
    [
      "the win closed at 22:52 UTC on 30 Nov, already 1 Dec in Addis",
      "2026-12-03T22:00:00.000Z",
      1,
    ],
  ])("the sample's monthWins (review C3): %s", (_, now, monthWins) => {
    const { me } = createMockApi({ now: () => new Date(now) }).db;
    expect(me.stats).toEqual({ dropsJoined: me.stats.dropsJoined, wins: 1, monthWins });
  });
});

describe("hiding Get started (mock)", () => {
  it("PATCH /me/preferences {homeChecklistHidden: true} hides it: /me's onboarding follows", async () => {
    expect(mock.db.me.onboarding?.checklistHidden).toBe(false);
    const saved = await unwrap(
      api.PATCH("/me/preferences", {
        params: { header: idempotencyHeader(newIdempotencyKey()) },
        body: { homeChecklistHidden: true },
      }),
    );
    expect(saved.homeChecklistHidden).toBe(true);
    const me = await unwrap(api.GET("/me"));
    expect(me.onboarding).toMatchObject({ checklistHidden: true });
  });

  it("onboarding.dropJoined is stats' (> 0), never a remembered value, also when /me had no onboarding (review C2)", async () => {
    mock.db.me.stats = { dropsJoined: 2, wins: 0, monthWins: 0 };
    delete (mock.db.me as Partial<typeof mock.db.me>).onboarding;
    await unwrap(
      api.PATCH("/me/preferences", {
        params: { header: idempotencyHeader(newIdempotencyKey()) },
        body: { homeChecklistHidden: true },
      }),
    );
    expect((await unwrap(api.GET("/me"))).onboarding).toEqual({
      dropJoined: true,
      checklistHidden: true,
    });
  });

  it("the saved preference survives a reload (the mock user's preset): the card stays hidden", () => {
    const user = checkMockUser({ preferences: { homeChecklistHidden: true } });
    const db = applyMockUser(createMockApi().db, user);
    expect(db.me.onboarding?.checklistHidden).toBe(true);
  });
});

// 0.13.8 (B16e, F23b review C1): the rename's refusals carry what the contract says is always present with them.
describe("PATCH /me/handle's refusals (mock)", () => {
  const rename = () =>
    api.PATCH("/me/handle", {
      params: { header: idempotencyHeader(newIdempotencyKey()) },
      body: { handle: "Selam_43" },
    });

  it("HANDLE_CHANGE_TOO_SOON carries nextChangeAt (30 days on); HANDLE_INVALID its reason", async () => {
    mock.use("handle:HANDLE_CHANGE_TOO_SOON", { once: true });
    const soon = await rename();
    expect(soon.response.status).toBe(409);
    expect(soon.error).toMatchObject({
      code: "HANDLE_CHANGE_TOO_SOON",
      nextChangeAt: "2026-12-20T11:45:30.000Z",
    });
    mock.use("handle:HANDLE_INVALID", { once: true });
    const invalid = await rename();
    expect(invalid.response.status).toBe(422);
    expect(invalid.error).toMatchObject({ code: "HANDLE_INVALID", reason: "TOO_SHORT" });
  });

  it("a scenario may set its own nextChangeAt, as an RFC 3339 time only", () => {
    expect(() =>
      mock.use("handle:HANDLE_CHANGE_TOO_SOON", { nextChangeAt: "2026-12-01T00:00:00Z" }),
    ).not.toThrow();
    expect(() => mock.use("handle:HANDLE_CHANGE_TOO_SOON", { nextChangeAt: "soon" })).toThrow(
      /RFC 3339/,
    );
  });
});

// F30c: the rename's rules on the mock, in the contract's order (the rule, LOCKED_LIVE, your own handle, TOO_SOON,
// another account's), and the check that answers the same.
describe("PATCH /me/handle's order and GET /handles/check (mock, F30c)", () => {
  const renameTo = (handle: string, key = newIdempotencyKey()) =>
    api.PATCH("/me/handle", { params: { header: idempotencyHeader(key) }, body: { handle } });
  const check = (handle: string) =>
    unwrap(api.GET("/handles/check", { params: { query: { handle } } }));
  /** No joined drop running: the sample's user is in the live Galaxy drop, which locks a rename. */
  const unlock = () => delete mock.db.myDrops[galaxy];

  it("a fresh account renames at once; the answer says when the next change is allowed (30 days on)", async () => {
    unlock();
    const { data, response } = await renameTo("Lidya_7");
    expect(response.status).toBe(200);
    expect(data).toEqual({ handle: "Lidya_7", handleChangeableAt: "2026-12-20T11:45:30.000Z" });
    expect(mock.db.me.handle).toBe("Lidya_7");
    expect((await unwrap(api.GET("/me"))).handleChangeableAt).toBe("2026-12-20T11:45:30.000Z");
  });

  it("the same key returns its stored 200, even once a new rename would be too soon; a new key is refused", async () => {
    unlock();
    const key = newIdempotencyKey();
    const first = await renameTo("Lidya_7", key);
    const replay = await renameTo("Lidya_7", key);
    expect(replay.response.status).toBe(200);
    expect(replay.data).toEqual(first.data);
    const again = await renameTo("Lidya_8");
    expect(again.response.status).toBe(409);
    expect(again.error).toMatchObject({
      code: "HANDLE_CHANGE_TOO_SOON",
      nextChangeAt: "2026-12-20T11:45:30.000Z",
    });
  });

  it("a case-only rename of your own handle is a rename: the 30 days start", async () => {
    unlock();
    expect((await renameTo("selam_42")).response.status).toBe(200);
    expect(mock.db.me.handle).toBe("selam_42");
    expect((await renameTo("Selam_42")).error).toMatchObject({ code: "HANDLE_CHANGE_TOO_SOON" });
  });

  it("locked around a joined drop: LIVE or PAUSED, or SCHEDULED a minute from its start, not earlier", async () => {
    expect((await renameTo("Lidya_7")).error).toMatchObject({ code: "HANDLE_LOCKED_LIVE" });
    mock.db.drops[galaxy]!.status = "PAUSED";
    expect((await renameTo("Lidya_7")).error).toMatchObject({ code: "HANDLE_LOCKED_LIVE" });
    unlock();
    const tv = mock.db.drops[lgTv]!;
    mock.db.myDrops[lgTv] = {
      registeredAt: "2026-11-20T10:00:00.000Z",
      entryPaidSantim: ETB(10),
      bidsUsed: 0,
      spentSantim: ETB(10),
    };
    tv.startAt = new Date(Date.parse("2026-11-20T11:45:30.000Z") + 59_000).toISOString();
    expect((await renameTo("Lidya_7")).error).toMatchObject({ code: "HANDLE_LOCKED_LIVE" });
    tv.startAt = new Date(Date.parse("2026-11-20T11:45:30.000Z") + 61_000).toISOString();
    expect((await renameTo("Lidya_7")).response.status).toBe(200);
  });

  it("the contract's order: the rule before the lock, the lock before your own, your own before too soon, too soon before another's", async () => {
    // Locked (the joined live drop), yet a bad name is the rule's answer first.
    expect((await renameTo("ab")).error).toMatchObject({
      code: "HANDLE_INVALID",
      reason: "TOO_SHORT",
    });
    // Locked, and your own exact handle: the lock first.
    expect((await renameTo("Selam_42")).error).toMatchObject({ code: "HANDLE_LOCKED_LIVE" });
    unlock();
    mock.db.me.handleChangeableAt = "2026-12-01T00:00:00.000Z";
    // Too soon, and your own: TAKEN first; too soon, and another account's: TOO_SOON first.
    expect((await renameTo("Selam_42")).error).toMatchObject({ code: "HANDLE_TAKEN" });
    expect((await renameTo("meron_19")).error).toMatchObject({ code: "HANDLE_CHANGE_TOO_SOON" });
    mock.db.me.handleChangeableAt = "2026-11-20T11:45:29.000Z";
    expect((await renameTo("meron_19")).error).toMatchObject({ code: "HANDLE_TAKEN" });
  });

  it.each([
    ["Selam-42", "BAD_CHARACTERS"],
    ["Selamሰላም", "MIXED_SCRIPTS"],
    ["Selam123456", "NOT_ALLOWED"],
    ["A".repeat(17), "TOO_LONG"],
  ] as const)("%s is HANDLE_INVALID %s, and the check says the same", async (handle, reason) => {
    expect((await renameTo(handle)).error).toMatchObject({ code: "HANDLE_INVALID", reason });
    expect(await check(handle)).toEqual({ available: false, reason });
  });

  it("the check: your own exact handle and another account's are TAKEN; a case-only change of yours is free", async () => {
    expect(await check("Selam_42")).toEqual({ available: false, reason: "TAKEN" });
    expect(await check("MERON_19")).toEqual({ available: false, reason: "TAKEN" });
    expect(await check("selam_42")).toEqual({ available: true, reason: null });
    expect(await check("Lidya_7")).toEqual({ available: true, reason: null });
  });

  it("after a rename the old handle is no one's: free to check, and the new one is yours", async () => {
    unlock();
    await renameTo("Lidya_7");
    expect(await check("Selam_42")).toEqual({ available: true, reason: null });
    expect(await check("Lidya_7")).toEqual({ available: false, reason: "TAKEN" });
  });
});

describe("GET /me/drops' pages and outcomes (F30b)", () => {
  /** `n` more joined upcoming drops, copies of the LG TV with their own ids (the sample has six drops). */
  const joinMore = (n: number) => {
    const tv = mock.db.drops[lgTv]!;
    for (let i = 0; i < n; i++) {
      const id = `d0000000-0000-4000-8000-${String(900 + i).padStart(12, "0")}`;
      mock.db.drops[id] = {
        ...structuredClone(tv),
        id,
        code: dropCode(id),
        startAt: new Date(Date.parse(tv.startAt) + (i + 1) * 3_600_000).toISOString(),
      };
      mock.db.myDrops[id] = {
        registeredAt: "2026-11-20T10:00:00.000Z",
        entryPaidSantim: tv.entryFeeSantim,
        bidsUsed: 0,
        spentSantim: tv.entryFeeSantim,
      };
    }
  };
  const page = (tab: "active" | "finished", cursor?: string) =>
    api.GET("/me/drops", { params: { query: { tab, ...(cursor ? { cursor } : {}) } } });

  it("pages of 20: the next cursor gives the rest once, then null; no row twice", async () => {
    joinMore(23); // 24 active rows with the live Galaxy
    const first = await unwrap(page("active"));
    expect(first.items).toHaveLength(20);
    expect(first.nextCursor).not.toBeNull();
    const second = await unwrap(page("active", first.nextCursor!));
    expect(second.items).toHaveLength(4);
    expect(second.nextCursor).toBeNull();
    const ids = [...first.items, ...second.items].map((row) => row.dropId);
    expect(new Set(ids).size).toBe(24);
  });

  it("a cursor from the other tab, or a malformed one, is 422 VALIDATION", async () => {
    joinMore(23);
    const { nextCursor } = await unwrap(page("active"));
    for (const cursor of [nextCursor!, "nope"]) {
      const answer = await page("finished", cursor);
      expect(answer.response.status).toBe(422);
      expect(answer.error).toMatchObject({ code: "VALIDATION" });
    }
  });

  it("a won row carries its claim's status (F26a C3); a lost row none", async () => {
    const { items } = await unwrap(page("finished"));
    const wonRow = items.find((row) => row.dropId === won)!;
    expect(wonRow.outcome).toMatchObject({ won: true, claimStatus: mock.db.claims[won]!.status });
    expect(items.find((row) => row.dropId === lost)!.outcome).toMatchObject({
      won: false,
      claimStatus: null,
    });
  });
});

describe("GET /me/drops by 0.13.24's rules (F30d)", () => {
  const page = (query: Record<string, string>) =>
    api.GET("/me/drops", { params: { query: query as { tab: "active" } } });
  /** A joined copy of the LG TV with its own id, status and start (and a close for the finished tab). */
  const join = (n: number, over: Partial<(typeof mock.db.drops)[string]>, closedAt?: string) => {
    const tv = mock.db.drops[lgTv]!;
    const id = `d0000000-0000-4000-8000-${String(700 + n).padStart(12, "0")}`;
    mock.db.drops[id] = { ...structuredClone(tv), id, code: dropCode(id), ...over };
    mock.db.myDrops[id] = {
      registeredAt: "2026-11-20T10:00:00.000Z",
      entryPaidSantim: tv.entryFeeSantim,
      bidsUsed: 2,
      spentSantim: tv.entryFeeSantim + LADDER[0]! + LADDER[1]!,
    };
    if (closedAt)
      mock.db.results[id] = { ...structuredClone(mock.db.results[lost]!), dropId: id, closedAt };
    return id;
  };

  it("every row carries its drop's main photo as product.image (request 021), in both tabs", async () => {
    for (const tab of ["active", "finished"]) {
      const { items } = await unwrap(page({ tab }));
      expect(items.length).toBeGreaterThan(0);
      for (const row of items)
        expect(row.product.image).toBe(mock.db.drops[row.dropId]!.product.image);
    }
  });

  it("finished: no next fee; CANCELLED never the leader and names none; NO_WINNER and POSTPONED name none", async () => {
    const cancelled = join(1, { status: "CANCELLED" }, "2026-11-20T09:00:00.000Z");
    const noWinner = join(2, { status: "NO_WINNER" }, "2026-11-20T08:00:00.000Z");
    const postponed = join(3, { status: "POSTPONED" }, "2026-11-20T07:00:00.000Z");
    for (const id of [cancelled, noWinner, postponed]) mock.db.leaders[id] = mock.db.me.handle;
    const { items } = await unwrap(page({ tab: "finished" }));
    for (const row of items) expect(row.mine.nextFeeSantim).toBeNull();
    const byId = (id: string) => items.find((row) => row.dropId === id)!;
    expect(byId(cancelled).mine.isLeader).toBe(false);
    // Both refund the entry and the bids paid (0.13.24), when the result doesn't say otherwise.
    for (const id of [cancelled, postponed]) mock.db.results[id]!.refundedSantim = null;
    const again = (await unwrap(page({ tab: "finished" }))).items;
    for (const id of [cancelled, postponed])
      expect(again.find((row) => row.dropId === id)!.outcome!.refundedSantim).toBe(
        mock.db.myDrops[id]!.spentSantim,
      );
    for (const id of [cancelled, noWinner, postponed]) expect(byId(id).leaderHandle).toBeNull();
  });

  it("ties: the same start → dropId ascending in active; the same close → dropId descending in finished", async () => {
    const startAt = "2026-11-25T18:00:00.000Z";
    const b = join(12, { status: "SCHEDULED", startAt });
    const a = join(11, { status: "SCHEDULED", startAt });
    const active = (await unwrap(page({ tab: "active" }))).items.map((row) => row.dropId);
    expect(active.indexOf(a)).toBe(active.indexOf(b) - 1);
    const closedAt = "2026-11-20T06:00:00.000Z";
    const x = join(21, { status: "NO_WINNER" }, closedAt);
    const y = join(22, { status: "NO_WINNER" }, closedAt);
    const finished = (await unwrap(page({ tab: "finished" }))).items.map((row) => row.dropId);
    expect(finished.indexOf(y)).toBe(finished.indexOf(x) - 1);
  });

  it.each([
    ["a cursor over 200 characters", { tab: "active", cursor: `active:${"0".repeat(200)}` }],
    ["a missing tab", {}],
    ["an unknown tab", { tab: "all" }],
    ["a cursor past the end (out of range)", { tab: "active", cursor: "active:999999" }],
  ])("%s is 422 VALIDATION", async (_, query) => {
    const answer = await page(query as Record<string, string>);
    expect(answer.response.status).toBe(422);
    expect(answer.error).toMatchObject({ code: "VALIDATION" });
  });
});

describe("safer play off (0.13.23, B20c): PUT /me/limits and POST /me/break (mock)", () => {
  it("answer 409 FLAG_OFF and change nothing while /config's flags.saferPlay is false", async () => {
    mock.db.config.flags.saferPlay = false;
    const before = structuredClone({
      limits: mock.db.me.limits,
      breakUntil: mock.db.me.breakUntil,
    });
    const limits = await api.PUT("/me/limits", {
      params: { header: idempotencyHeader(newIdempotencyKey()) },
      body: { dailyLimitSantim: 20000 },
    });
    expect(limits.response.status).toBe(409);
    expect(limits.error).toMatchObject({ code: "FLAG_OFF" });
    const pause = await api.POST("/me/break", {
      params: { header: idempotencyHeader(newIdempotencyKey()) },
      body: { duration: "24h" },
    });
    expect(pause.response.status).toBe(409);
    expect(pause.error).toMatchObject({ code: "FLAG_OFF" });
    expect({ limits: mock.db.me.limits, breakUntil: mock.db.me.breakUntil }).toEqual(before);
  });

  it("a key's answer stored while it was on still replays once it is off; a new key is refused", async () => {
    mock.db.config.flags.saferPlay = true;
    const key = newIdempotencyKey();
    const send = (header = key) =>
      api.POST("/me/break", {
        params: { header: idempotencyHeader(header) },
        body: { duration: "24h" },
      });
    const first = await send();
    expect(first.response.status).toBe(200);
    mock.db.config.flags.saferPlay = false;
    const again = await send();
    expect(again.response.status).toBe(200);
    expect(again.data).toEqual(first.data);
    expect((await send(newIdempotencyKey())).response.status).toBe(409);
  });
});

describe("Me on 0.13.26 (B22d; F30e)", () => {
  const me = () => unwrap(api.GET("/me"));
  const patch = (body: Record<string, unknown>) =>
    api.PATCH("/me/preferences", {
      params: { header: idempotencyHeader(newIdempotencyKey()) },
      body: body as never,
    });

  it("serves the four fields: the own mask, SMS, the claim not ended, the next rename", async () => {
    const answer = await me();
    expect(answer.phoneMaskedOwn).toMatch(/^\+251 9•• ••• \d{3}$/);
    expect(answer.verification).toBe("SMS");
    expect(answer.pendingClaim).toMatchObject({
      dropId: won,
      status: "UNCLAIMED",
      code: dropCode(won),
    });
    // Never renamed: allowed now, the time of this answer.
    expect(answer.handleChangeableAt).toBe("2026-11-20T11:45:30.000Z");
    mock.db.me.handleChangeableAt = "2026-12-20T11:45:30.000Z";
    expect((await me()).handleChangeableAt).toBe("2026-12-20T11:45:30.000Z");
  });

  it("pendingClaim moves with the claim: DETAILS_CONFIRMED served as it is; DELIVERED or FORFEITED is null", async () => {
    mock.db.claims[won]!.status = "DETAILS_CONFIRMED";
    expect((await me()).pendingClaim).toMatchObject({ dropId: won, status: "DETAILS_CONFIRMED" });
    for (const ended of ["DELIVERED", "FORFEITED"] as const) {
      mock.db.claims[won]!.status = ended;
      expect((await me()).pendingClaim).toBeNull();
    }
  });

  it("the one waiting on the winner comes first, then the oldest won", async () => {
    // A second prize, won later than D1, waiting on DROP; D1 waiting on the winner wins the place.
    // `lost` is inserted after `won` but won earlier: the order is the sort's, not the insertion's (review Q2).
    mock.db.claims[lost] = { ...mock.db.claims[won]!, dropId: lost, status: "CALLING" };
    mock.db.results[lost] = { ...mock.db.results[lost]!, closedAt: "2026-11-17T10:00:00.000Z" };
    mock.db.results[won] = { ...mock.db.results[won]!, closedAt: "2026-11-18T10:00:00.000Z" };
    mock.db.claims[won]!.status = "DETAILS_CONFIRMED";
    expect((await me()).pendingClaim?.dropId).toBe(lost); // both wait on DROP: the oldest won
    mock.db.claims[won]!.status = "UNREACHABLE";
    expect((await me()).pendingClaim).toMatchObject({ dropId: won, status: "UNREACHABLE" });
    // Without a result, the claim window's start ranks it (its deadline − 14 days), not the deadline itself.
    delete mock.db.results[lost];
    mock.db.claims[won]!.status = "DETAILS_CONFIRMED";
    mock.db.claims[lost]!.claimDeadline = new Date(
      Date.parse("2026-11-17T10:00:00.000Z") + 14 * 24 * 3600 * 1000,
    ).toISOString();
    expect((await me()).pendingClaim?.dropId).toBe(lost);
  });

  it("of two waiting on the winner, the oldest won comes first (review note)", async () => {
    mock.db.claims[lost] = { ...mock.db.claims[won]!, dropId: lost, status: "UNREACHABLE" };
    mock.db.results[lost] = { ...mock.db.results[lost]!, closedAt: "2026-11-17T10:00:00.000Z" };
    mock.db.results[won] = { ...mock.db.results[won]!, closedAt: "2026-11-18T10:00:00.000Z" };
    expect((await me()).pendingClaim).toMatchObject({ dropId: lost, status: "UNREACHABLE" });
    mock.db.results[lost] = { ...mock.db.results[lost]!, closedAt: "2026-11-19T10:00:00.000Z" };
    expect((await me()).pendingClaim).toMatchObject({ dropId: won, status: "UNCLAIMED" });
  });

  describe("PATCH /me/preferences without the current consent: 422, then 403, an opt-out passes", () => {
    const withoutConsent = () => {
      mock.db.me.consentVersion = "2026-01-01";
    };

    it("an opt-out only (each false, nothing else) is taken; turning one off that is off passes too", async () => {
      withoutConsent();
      mock.db.me.preferences.newDropAlerts = true;
      const { response } = await patch({ newDropAlerts: false, showMaskedPhone: false });
      expect(response.status).toBe(200);
      expect(mock.db.me.preferences.newDropAlerts).toBe(false);
    });

    it("anything else is 403 CONSENT_REQUIRED and changes nothing: a switch on, the locale, or the checklist either way (0.13.29)", async () => {
      withoutConsent();
      for (const body of [
        { newDropAlerts: true },
        { locale: "am" },
        { smsReminders: false, locale: "en" },
        // B22e (F47, review SEC1): Home's checklist isn't an opt-out, hidden or shown again.
        { homeChecklistHidden: true },
        { homeChecklistHidden: false },
        { smsReminders: false, homeChecklistHidden: false },
      ]) {
        const before = structuredClone(mock.db.me.preferences);
        const { response, error } = await patch(body);
        expect(response.status, JSON.stringify(body)).toBe(403);
        expect(error).toMatchObject({ code: "CONSENT_REQUIRED" });
        expect(mock.db.me.preferences).toEqual(before);
      }
    });

    // F42 (F30e C1): the server checks the body and the consent before it looks at the key; the mock did it after.
    it("a reused key is checked after the body and the consent: a repeat without consent is 403, a bad body its 422", async () => {
      const key = newIdempotencyKey();
      const send = (body: Record<string, unknown>) =>
        api.PATCH("/me/preferences", {
          params: { header: idempotencyHeader(key) },
          body: body as never,
        });
      expect((await send({ newDropAlerts: true })).response.status).toBe(200);
      // The same request again, now without the consent: 403, not the stored 200.
      withoutConsent();
      const again = await send({ newDropAlerts: true });
      expect(again.response.status).toBe(403);
      expect(again.error).toMatchObject({ code: "CONSENT_REQUIRED" });
      // A bad body under the used key: the body's own 422, not the "used for a different request" one.
      mock.db.me.consentVersion = mock.db.me.currentConsentVersion;
      const bad = await send({ locale: "fr" });
      expect(bad.response.status).toBe(422);
      expect(bad.error).toMatchObject({ code: "VALIDATION" });
      expect(JSON.stringify(bad.error)).not.toMatch(/already used/);
      // A good body still replays the stored answer (review Q6: the log says it was a replay, not a fresh run).
      expect((await send({ newDropAlerts: true })).response.status).toBe(200);
      expect(mock.log.at(-1)).toMatchObject({ op: "PATCH /me/preferences", replayed: true });
    });

    it("an invalid body is 422 VALIDATION with or without the consent (the body is checked first)", async () => {
      for (const consent of [false, true]) {
        if (!consent) withoutConsent();
        else mock.db.me.consentVersion = mock.db.me.currentConsentVersion;
        for (const body of [{}, { bogus: true }, { newDropAlerts: "no" }, { locale: "fr" }]) {
          const { response } = await patch(body);
          expect(response.status, `${consent} ${JSON.stringify(body)}`).toBe(422);
        }
      }
    });
  });
});
