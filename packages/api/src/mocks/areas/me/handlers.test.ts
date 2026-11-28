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
