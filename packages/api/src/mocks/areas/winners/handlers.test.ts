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

  it("the winner's numbers and mask are the result's own: the card and the result it opens agree (review C1)", async () => {
    const { items } = await unwrap(anonymous.GET("/winners", { params: { query: {} } }));
    for (const row of items) {
      const result = mock.db.results[row.dropId]!;
      expect(row.winnerBidsUsed).toBe(result.winnerBidsUsed);
      expect(row.winnerSpentSantim).toBe(result.winnerSpentSantim);
      expect(row.winnerPhoneMask).toBe(result.winnerPhoneMask ?? null);
    }
    mock.db.results[FIXTURE_IDS.lost]!.winnerPhoneMask = "+251 9•• ••• •77";
    const again = await unwrap(anonymous.GET("/winners", { params: { query: {} } }));
    expect(again.items.find((row) => row.dropId === FIXTURE_IDS.lost)!.winnerPhoneMask).toBe(
      "+251 9•• ••• •77",
    );
  });

  it("a drop the mock closed itself (no numbers in its result): counted from its log, or left out — never made up", async () => {
    const result = mock.db.results[FIXTURE_IDS.won]!;
    result.winnerBidsUsed = null;
    result.winnerSpentSantim = null;
    const counted = (mock.db.bids[FIXTURE_IDS.won] ?? []).filter(
      (bid) => bid.handle === "Selam_42",
    ).length;
    const { items } = await unwrap(anonymous.GET("/winners", { params: { query: {} } }));
    const row = items.find((item) => item.dropId === FIXTURE_IDS.won);
    if (counted === 0) expect(row).toBeUndefined();
    else expect(row!.winnerBidsUsed).toBe(counted);
    mock.db.bids[FIXTURE_IDS.won] = [];
    const none = await unwrap(anonymous.GET("/winners", { params: { query: {} } }));
    expect(none.items.map((item) => item.dropId)).not.toContain(FIXTURE_IDS.won);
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

  it("q: the code exactly, as by-code reads it (any case, with or without DR-); a part of a code finds nothing (review C5)", async () => {
    const code = mock.db.drops[FIXTURE_IDS.won]!.code; // DR-0006H
    for (const q of [code, code.toLowerCase(), code.slice(3)]) {
      const { items } = await unwrap(anonymous.GET("/winners", { params: { query: { q } } }));
      expect([q, items.map((row) => row.dropId)]).toEqual([q, [FIXTURE_IDS.won]]);
    }
    for (const q of ["DR-", code.slice(0, 6)]) {
      const { items } = await unwrap(anonymous.GET("/winners", { params: { query: { q } } }));
      expect([q, items]).toEqual([q, []]);
    }
  });

  it("q: a code typed without its dash or with O for 0 is normalised as by-code does (F12d C1)", async () => {
    const code = mock.db.drops[FIXTURE_IDS.won]!.code; // DR-0006H
    for (const q of [code.replace("-", ""), code.replaceAll("0", "O").toLowerCase()]) {
      const { items } = await unwrap(anonymous.GET("/winners", { params: { query: { q } } }));
      expect([q, items.map((row) => row.dropId)]).toEqual([q, [FIXTURE_IDS.won]]);
    }
  });

  it("q empty once trimmed, or with a control character: 422 (review C5)", async () => {
    for (const q of [" ", "LG\tTV"]) {
      const { response } = await anonymous.GET("/winners", { params: { query: { q } } });
      expect([q, response.status]).toEqual([q, 422]);
    }
  });

  it("ties on closedAt by dropId descending (review C5)", async () => {
    mock.db.results[FIXTURE_IDS.won]!.closedAt = mock.db.results[FIXTURE_IDS.lost]!.closedAt;
    const { items } = await unwrap(anonymous.GET("/winners", { params: { query: {} } }));
    const ids = [FIXTURE_IDS.lost, FIXTURE_IDS.won].sort().reverse();
    expect(items.map((row) => row.dropId)).toEqual(ids);
  });

  it("the delivery photo only while consented, never for a forfeited win (review S1)", async () => {
    const url = "https://cdn.drop.example/delivery/d2.webp";
    mock.db.deliveryPhotos[FIXTURE_IDS.lost] = url;
    const shown = await unwrap(anonymous.GET("/winners", { params: { query: {} } }));
    expect(shown.items.find((row) => row.dropId === FIXTURE_IDS.lost)!.deliveryPhotoUrl).toBe(url);
    expect(shown.items.find((row) => row.dropId === FIXTURE_IDS.won)!.deliveryPhotoUrl).toBeNull();
    mock.db.results[FIXTURE_IDS.lost]!.status = "FORFEITED";
    const forfeited = await unwrap(anonymous.GET("/winners", { params: { query: {} } }));
    expect(
      forfeited.items.find((row) => row.dropId === FIXTURE_IDS.lost)!.deliveryPhotoUrl,
    ).toBeNull();
  });

  it("deliveryStatus is DELIVERED for a FULFILLED drop only: null while AWARDED, always null when forfeited (0.13.30, F50)", async () => {
    const statusOf = async (dropId: string) =>
      (await unwrap(anonymous.GET("/winners", { params: { query: {} } }))).items.find(
        (row) => row.dropId === dropId,
      )!.deliveryStatus;
    expect(await statusOf(FIXTURE_IDS.lost)).toBeNull(); // AWARDED
    mock.db.results[FIXTURE_IDS.lost]!.status = "FULFILLED";
    expect(await statusOf(FIXTURE_IDS.lost)).toBe("DELIVERED");
    mock.db.results[FIXTURE_IDS.lost]!.status = "FORFEITED";
    expect(await statusOf(FIXTURE_IDS.lost)).toBeNull();
  });

  it("pages of 20 by nextCursor, the same q each time; the last page's cursor is null (F31a)", async () => {
    // 45 awarded drops: the sample's two and 43 copies of the lost one, a minute apart.
    const lost = mock.db.results[FIXTURE_IDS.lost]!;
    for (let i = 0; i < 43; i += 1) {
      const id = `d0000000-0000-4000-8000-${String(900000000000 + i)}`;
      mock.db.drops[id] = { ...mock.db.drops[FIXTURE_IDS.lost]!, id };
      mock.db.results[id] = {
        ...lost,
        dropId: id,
        closedAt: new Date(Date.parse(lost.closedAt!) - (i + 1) * 60_000).toISOString(),
      };
    }
    const pages: number[] = [];
    let cursor: string | undefined;
    do {
      const page = await unwrap(
        anonymous.GET("/winners", { params: { query: cursor ? { cursor } : {} } }),
      );
      pages.push(page.items.length);
      cursor = page.nextCursor ?? undefined;
    } while (cursor);
    expect(pages).toEqual([20, 20, 5]);
  });
});
