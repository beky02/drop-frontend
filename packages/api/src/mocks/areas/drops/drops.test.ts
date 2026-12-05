// GET /drops on the mock pages its lists by 20, with a cursor tied to its status (contract; F25b).
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { dropsQuery } from "../../../queries/drops";
import { FIXTURE_IDS, MOCK_BASE_URL } from "../../index";
import { setupMockServer } from "../../node";
import { dropCode } from "./fixtures";

const mock = setupMockServer();
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({
  baseUrl: MOCK_BASE_URL,
  getToken: () => "mock-access-token-for-tests",
});

/** `count` more upcoming drops, copies of the LG TV one a minute apart. */
function addUpcoming(count: number) {
  const template = mock.db.drops[FIXTURE_IDS.lgTv]!;
  for (let i = 0; i < count; i += 1) {
    const id = `00000000-0000-4000-8000-${String(900_000_000_000 + i).padStart(12, "0")}`;
    mock.db.drops[id] = {
      ...structuredClone(template),
      id,
      code: dropCode(id),
      startAt: new Date(Date.parse(template.startAt) + (i + 1) * 60_000).toISOString(),
    };
  }
}
const upcomingIds = () =>
  Object.values(mock.db.drops)
    .filter((drop) => drop.status === "SCHEDULED")
    .map((drop) => drop.id);

describe("GET /drops pages (mock, F25b)", () => {
  it("pages of 20 with a cursor for the same status; the list query reads them all, each drop once", async () => {
    addUpcoming(30);
    const first = await api.GET("/drops", { params: { query: { status: "upcoming" } } });
    expect(first.data!.items).toHaveLength(20);
    expect(first.data!.nextCursor).toEqual(expect.any(String));
    const all = await dropsQuery(api, "upcoming").queryFn!({
      signal: new AbortController().signal,
    } as never);
    const ids = all.items.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(upcomingIds().sort());
    expect(ids.length).toBeGreaterThan(20);
  });

  it("a cursor from another status, or one that isn't ours, is 422 VALIDATION", async () => {
    addUpcoming(30);
    const first = await api.GET("/drops", { params: { query: { status: "upcoming" } } });
    const foreign = await api.GET("/drops", {
      params: { query: { status: "live", cursor: first.data!.nextCursor! } },
    });
    expect(foreign.response.status).toBe(422);
    expect(foreign.error).toMatchObject({ code: "VALIDATION" });
    const made = await api.GET("/drops", {
      params: { query: { status: "upcoming", cursor: "nope" } },
    });
    expect(made.response.status).toBe(422);
  });

  it("kind=kit lists only kits, kind=product the rest, no kind every drop; cursors keep their kind (0.13.41)", async () => {
    addUpcoming(30);
    const kitId = Object.keys(mock.db.drops).find((id) =>
      id.startsWith("00000000-0000-4000-8000-9"),
    )!;
    mock.db.drops[kitId]!.product = {
      ...mock.db.drops[kitId]!.product,
      kind: "KIT",
      items: [
        { qty: 2, name: "TV" },
        { qty: 2, name: "PS5" },
      ],
    };
    const kits = await api.GET("/drops", {
      params: { query: { status: "upcoming", kind: "kit" } },
    });
    expect(kits.data!.items.map((item) => item.id)).toEqual([kitId]);
    expect(kits.data!.items[0]!.product.items).toHaveLength(2);
    const products = await api.GET("/drops", {
      params: { query: { status: "upcoming", kind: "product" } },
    });
    expect(products.data!.items.every((item) => item.product.kind === "PRODUCT")).toBe(true);
    const every = await api.GET("/drops", { params: { query: { status: "upcoming" } } });
    const crossed = await api.GET("/drops", {
      params: { query: { status: "upcoming", kind: "product", cursor: every.data!.nextCursor! } },
    });
    expect(crossed.response.status).toBe(422);
    const kept = await api.GET("/drops", {
      params: {
        query: { status: "upcoming", kind: "product", cursor: products.data!.nextCursor! },
      },
    });
    expect(kept.response.status).toBe(200);
    expect(kept.data!.items.some((item) => item.id === kitId)).toBe(false);
  });
});
