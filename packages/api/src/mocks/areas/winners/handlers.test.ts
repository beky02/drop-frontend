// GET /winners on the mock (F26a): the sample's awarded drops, newest first, the mask only for a winner who opted in.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { unwrap } from "../../../problem";
import { FIXTURE_IDS, MOCK_BASE_URL } from "../../index";
import { setupMockServer } from "../../node";

const mock = setupMockServer({ now: () => new Date("2026-11-20T11:45:30.000Z") });
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const anonymous = createApiClient({ baseUrl: MOCK_BASE_URL, getToken: () => null });

describe("GET /winners (mock)", () => {
  it("lists every awarded drop, newest closedAt first, each linking to its drop by code", async () => {
    const { items, nextCursor } = await unwrap(
      anonymous.GET("/winners", { params: { query: {} } }),
    );
    expect(items.map((row) => [row.dropId, row.winnerHandle])).toEqual([
      [FIXTURE_IDS.lost, "Abel_77"],
      [FIXTURE_IDS.won, "Selam_42"],
    ]);
    for (const row of items) expect(row.code).toMatch(/^DR-[0-9A-HJKMNP-TV-Z]{5}$/);
    expect(nextCursor).toBeNull();
  });

  it("the phone mask only for a winner who opted in; the spend and bids from the winner's record", async () => {
    const { items } = await unwrap(anonymous.GET("/winners", { params: { query: {} } }));
    const [abel, selam] = items;
    expect(abel).toMatchObject({ winnerPhoneMask: "+251 9•• ••• •77", winnerBidsUsed: 3 });
    expect(selam).toMatchObject({ winnerPhoneMask: null, winnerBidsUsed: 2 });
    expect(selam!.winnerSpentSantim).toBe(1000 + 200 + 300);
  });

  it("q matches the product name or the code, never anything else", async () => {
    const lost = await unwrap(anonymous.GET("/winners", { params: { query: {} } }));
    const name = lost.items[0]!.productName;
    const byName = await unwrap(
      anonymous.GET("/winners", { params: { query: { q: name.slice(0, 5) } } }),
    );
    expect(byName.items.map((row) => row.dropId)).toContain(FIXTURE_IDS.lost);
    const code = lost.items.find((row) => row.dropId === FIXTURE_IDS.won)!.code;
    const byCode = await unwrap(anonymous.GET("/winners", { params: { query: { q: code } } }));
    expect(byCode.items.map((row) => row.dropId)).toContain(FIXTURE_IDS.won);
    expect(byCode.items.every((row) => row.code === code)).toBe(true);
    const byPhone = await unwrap(anonymous.GET("/winners", { params: { query: { q: "77" } } }));
    expect(byPhone.items).toEqual([]);
  });
});
