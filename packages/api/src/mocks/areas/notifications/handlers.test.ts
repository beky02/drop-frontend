// The notifications area on the mock (F32a): the inbox newest first in pages of 50, the Unread tab, and the read marks
// (`{ids}` or `{all, upTo}`), with the bell's count on `GET /me`.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { idempotencyHeader, newIdempotencyKey } from "../../../idempotency";
import { toProblem, unwrap } from "../../../problem";
import type { components } from "../../../schema";
import { MOCK_BASE_URL } from "../../index";
import { setupMockServer } from "../../node";
import { NOTIFICATIONS_PAGE } from "./handlers";

type Notice = components["schemas"]["Notification"];

const mock = setupMockServer({ now: () => new Date("2026-11-20T11:45:30.000Z") });
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({
  baseUrl: MOCK_BASE_URL,
  getToken: () => "mock-access-token-for-tests",
});

const list = (query: { unread?: boolean; cursor?: string } = {}) =>
  unwrap(api.GET("/me/notifications", { params: { query } }));
const read = (body: { ids: string[] } | { all: true; upTo: string }, key = newIdempotencyKey()) =>
  unwrap(api.POST("/me/notifications/read", { params: { header: idempotencyHeader(key) }, body }));
const unreadOnMe = async () => (await unwrap(api.GET("/me"))).unreadNotifications;

/** `n` extra read notices, older than the sample's. */
function older(n: number): Notice[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `f0000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`,
    type: "WINNER_ANNOUNCED",
    createdAt: new Date(Date.parse("2026-11-01T00:00:00.000Z") - i * 60_000).toISOString(),
    readAt: "2026-11-02T00:00:00.000Z",
    dropId: null,
    dropCode: null,
    productName: "Galaxy A17",
    params: { handle: "Abel_77" },
  }));
}

describe("GET /me/notifications (mock)", () => {
  it("the sample's four notices, newest first, two unread; the bell says the same", async () => {
    const page = await list();
    expect(page.items.map((item) => item.type)).toEqual([
      "OUTBID",
      "DROP_STARTING",
      "WINNER_ANNOUNCED",
      "PRIZE_WAITING",
    ]);
    const times = page.items.map((item) => Date.parse(item.createdAt));
    expect([...times].sort((a, b) => b - a)).toEqual(times);
    expect(page.unreadCount).toBe(2);
    expect(page.nextCursor).toBeNull();
    expect(await unreadOnMe()).toBe(2);
  });

  it("unread=true keeps the unread ones; the count is the same on either tab", async () => {
    const page = await list({ unread: true });
    expect(page.items.map((item) => item.type)).toEqual(["OUTBID", "PRIZE_WAITING"]);
    expect(page.items.every((item) => item.readAt === null)).toBe(true);
    expect(page.unreadCount).toBe(2);
  });

  it("pages of 50: the next page from nextCursor, until it is null; a malformed cursor is 422", async () => {
    mock.db.notifications.push(...older(60));
    const first = await list();
    expect(first.items).toHaveLength(NOTIFICATIONS_PAGE);
    expect(first.nextCursor).not.toBeNull();
    const second = await list({ cursor: first.nextCursor! });
    expect(second.items).toHaveLength(64 - NOTIFICATIONS_PAGE);
    expect(second.nextCursor).toBeNull();
    const ids = [...first.items, ...second.items].map((item) => item.id);
    expect(new Set(ids).size).toBe(64);
    const bad = await list({ cursor: "nope" }).catch((error: unknown) => error);
    expect(toProblem(bad).code).toBe("VALIDATION");
  });
});

describe("the sample's notices agree with the rest of the sample (review C1–C4)", () => {
  it("each tells what the drops, the claim and the player's drops say happened, when it happened", async () => {
    const { items } = await list();
    const of = (type: Notice["type"]) => items.find((item) => item.type === type)!;
    const drops = mock.db.drops;
    // DROP_STARTING: 15 minutes before the drop's own start (the contract), for a drop she joined.
    const starting = of("DROP_STARTING");
    expect(starting.params.startAt).toBe(drops[starting.dropId!]!.startAt);
    expect(Date.parse(starting.params.startAt!) - Date.parse(starting.createdAt)).toBe(15 * 60_000);
    expect(mock.db.myDrops[starting.dropId!]).toBeDefined();
    // OUTBID: a drop she plays, by its leader, with her next fee.
    const outbid = of("OUTBID");
    const me = await unwrap(api.GET("/me/drops", { params: { query: { tab: "active" } } }));
    const row = me.items.find((item) => item.dropId === outbid.dropId)!;
    expect(row.leaderHandle).toBe(outbid.params.handle);
    expect(row.mine.nextFeeSantim).toBe(outbid.params.nextFeeSantim);
    // WINNER_ANNOUNCED: a drop she played, its winner, at or after its close.
    const winner = of("WINNER_ANNOUNCED");
    expect(mock.db.myDrops[winner.dropId!]).toBeDefined();
    const result = await unwrap(
      api.GET("/drops/{dropId}/result", { params: { path: { dropId: winner.dropId! } } }),
    );
    expect(result.winnerHandle).toBe(winner.params.handle);
    expect(Date.parse(winner.createdAt)).toBeGreaterThanOrEqual(Date.parse(result.closedAt!));
    // PRIZE_WAITING: her claim, still unclaimed.
    const prize = of("PRIZE_WAITING");
    expect(mock.db.claims[prize.dropId!]!.status).toBe("UNCLAIMED");
    // Every drop notice's code is its drop's.
    for (const item of items) if (item.dropId) expect(item.dropCode).toBe(drops[item.dropId]!.code);
  });
});

describe("POST /me/notifications/read (mock)", () => {
  it("{ids} marks those, ignoring unknown ones; the bell drops by one", async () => {
    const [outbid] = (await list({ unread: true })).items;
    await read({ ids: [outbid!.id, "a0000000-0000-4000-8000-00000000dead"] });
    const after = await list({ unread: true });
    expect(after.items.map((item) => item.type)).toEqual(["PRIZE_WAITING"]);
    expect(after.unreadCount).toBe(1);
    expect(await unreadOnMe()).toBe(1);
  });

  it("{all, upTo} marks every notice at or before upTo's createdAt: a newer one stays unread", async () => {
    const [newest] = (await list()).items;
    // A notice that arrives after the player last looked (an outbid updated in place gets a later createdAt).
    mock.db.notifications.push({
      ...newest!,
      id: "e0000000-0000-4000-8000-000000000099",
      createdAt: new Date(Date.parse(newest!.createdAt) + 1000).toISOString(),
      readAt: null,
    });
    await read({ all: true, upTo: newest!.id });
    const after = await list({ unread: true });
    expect(after.items.map((item) => item.id)).toEqual(["e0000000-0000-4000-8000-000000000099"]);
    expect(await unreadOnMe()).toBe(1);
  });

  it("a retry with the same key changes nothing more; a body that is neither shape is 422", async () => {
    const key = newIdempotencyKey();
    const [, prize] = (await list({ unread: true })).items;
    await read({ ids: [prize!.id] }, key);
    await read({ ids: [prize!.id] }, key);
    expect(
      mock.log.filter((entry) => entry.op === "POST /me/notifications/read").map((e) => e.replayed),
    ).toEqual([false, true]);
    for (const body of [
      { ids: [] },
      { all: false, upTo: prize!.id },
      { all: true },
      { ids: ["x"] },
    ]) {
      const refused = await read(body as never).catch((error: unknown) => error);
      expect(toProblem(refused).code).toBe("VALIDATION");
    }
  });
});
