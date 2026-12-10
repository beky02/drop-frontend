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

  describe("0.13.46 (B37, F100b): stats, filters and the chips", () => {
    /** Adds `n` copies of a sample winner (D2's TV, or D1's phone), a minute apart, with `change` on each result. */
    const addWinners = (
      n: number,
      {
        base = FIXTURE_IDS.lost,
        status = "AWARDED",
        kit = false,
        from = 0,
        price,
        spent,
      }: {
        base?: string;
        status?: "AWARDED" | "FULFILLED" | "FORFEITED";
        kit?: boolean;
        from?: number;
        price?: number | null;
        spent?: number;
      } = {},
    ) => {
      const result = mock.db.results[base]!;
      for (let i = 0; i < n; i += 1) {
        const id = `d0000000-0000-4000-8000-${String(900000000000 + from + i)}`;
        const drop = mock.db.drops[base]!;
        mock.db.drops[id] = {
          ...drop,
          id,
          product: {
            ...drop.product,
            ...(kit ? { kind: "KIT" as const, category: "GAMING" as const } : {}),
            ...(price === undefined ? {} : { referencePriceSantim: price }),
          },
        };
        mock.db.results[id] = {
          ...result,
          dropId: id,
          status,
          ...(spent === undefined ? {} : { winnerSpentSantim: spent }),
          closedAt: new Date(Date.parse(result.closedAt!) - (from + i + 1) * 60_000).toISOString(),
        };
      }
    };
    const first = (query: Record<string, string> = {}) =>
      anonymous.GET("/winners", { params: { query } });

    it("the first page carries filters; stats is null below 10 winners; a later page carries both as null", async () => {
      const page = await unwrap(first());
      expect(page.stats).toBeNull(); // the sample's 2
      expect(page.filters).toEqual([
        { category: "PHONE", count: 1 },
        { category: "TV", count: 1 },
      ]);
      addWinners(25);
      const one = await unwrap(first());
      expect(one.stats).not.toBeNull();
      const two = await unwrap(
        anonymous.GET("/winners", { params: { query: { cursor: one.nextCursor! } } }),
      );
      expect([two.stats, two.filters]).toEqual([null, null]);
    });

    it("stats: AWARDED and FULFILLED only (a forfeited win stays in the list and the chips), a null price left out, the mean half up", async () => {
      // The sample: D2 (TV, ETB 150,000, spent ETB 63) and D1 (phone, ETB 33,000, spent ETB 15).
      addWinners(7, { status: "FULFILLED", price: 100_000, spent: 1001 });
      addWinners(1, { from: 7, price: null, spent: 1000 });
      addWinners(3, { from: 8, status: "FORFEITED", price: 9_999_999 });
      const page = await unwrap(first());
      expect(page.items).toHaveLength(13);
      expect(page.filters).toEqual([
        { category: "TV", count: 12 },
        { category: "PHONE", count: 1 },
      ]);
      // 10 counted: 6300 + 1500 + 7 × 1001 + 1000 = 15807 → 1580.7 → 1581.
      expect(page.stats).toEqual({
        prizesWon: 10,
        totalPrizeValueSantim: 15_000_000 + 3_300_000 + 7 * 100_000,
        averageSpentSantim: 1581,
      });
      mock.db.results[FIXTURE_IDS.won]!.status = "FORFEITED";
      expect((await unwrap(first())).stats).toBeNull(); // 9 counted
    });

    it("stats: the mean on an exact half rounds up (1580.5 → 1581, not half-even's 1580; review M1)", async () => {
      addWinners(7, { status: "FULFILLED", price: 100_000, spent: 1001 });
      addWinners(1, { from: 7, spent: 998 });
      // 10 counted: 6300 + 1500 + 7 × 1001 + 998 = 15805.
      expect((await unwrap(first())).stats?.averageSpentSantim).toBe(1581);
    });

    it("filters: most first, ties in ProductCategory's order then kits; a kit counts under kit only, whatever its category", async () => {
      addWinners(1, { kit: true });
      const page = await unwrap(first());
      expect(page.filters).toEqual([
        { category: "PHONE", count: 1 },
        { category: "TV", count: 1 },
        { kind: "kit", count: 1 },
      ]);
      // Whatever the chip or q, the same counts.
      for (const query of [{ category: "TV" }, { kind: "kit" }, { q: "zzz" }] as Record<
        string,
        string
      >[]) {
        expect((await unwrap(first(query))).filters).toEqual(page.filters);
      }
      for (const result of Object.values(mock.db.results)) result.winnerHandle = null;
      expect((await unwrap(first())).filters).toEqual([]);
    });

    it("a chip narrows the list: category= its products, kind=kit the kits (a GAMING kit is not under GAMING)", async () => {
      addWinners(2, { kit: true });
      const handles = async (query: Record<string, string>) =>
        (await unwrap(first(query))).items.map((row) => [row.category, row.kind]);
      expect(await handles({ category: "TV" })).toEqual([["TV", "PRODUCT"]]);
      expect(await handles({ category: "PHONE" })).toEqual([["PHONE", "PRODUCT"]]);
      expect(await handles({ kind: "kit" })).toEqual([
        ["GAMING", "KIT"],
        ["GAMING", "KIT"],
      ]);
      expect(await handles({ category: "GAMING" })).toEqual([]);
    });

    it("a cursor belongs to its chip: another chip's, or none's, is 422 at cursor; category with kind is 422 at kind", async () => {
      addWinners(25);
      const tv = await unwrap(first({ category: "TV" }));
      const all = await unwrap(first());
      const next = await unwrap(first({ category: "TV", cursor: tv.nextCursor! }));
      expect(next.items.every((row) => row.category === "TV")).toBe(true);
      const refused = async (query: Record<string, string>) => {
        const { response, error } = await first(query);
        return [response.status, (error as { errors?: { loc: string[] }[] }).errors?.[0]?.loc];
      };
      expect(await refused({ cursor: tv.nextCursor! })).toEqual([422, ["query", "cursor"]]);
      expect(await refused({ category: "PHONE", cursor: tv.nextCursor! })).toEqual([
        422,
        ["query", "cursor"],
      ]);
      expect(await refused({ category: "TV", cursor: all.nextCursor! })).toEqual([
        422,
        ["query", "cursor"],
      ]);
      expect(await refused({ kind: "kit", cursor: tv.nextCursor! })).toEqual([
        422,
        ["query", "cursor"],
      ]);
      expect(await refused({ category: "TV", kind: "kit" })).toEqual([422, ["query", "kind"]]);
      expect(await refused({ kind: "product" })).toEqual([422, ["query", "kind"]]);
      expect(await refused({ category: "SHOES" })).toEqual([422, ["query", "category"]]);
    });
  });
});
