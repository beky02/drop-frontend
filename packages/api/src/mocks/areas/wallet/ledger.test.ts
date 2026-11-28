// The ledger on the mock (B24; F34a): `group` keeps one group, `q` a reference prefix (ignoring case) or a whole drop
// code's entries, 50 a page from a cursor that keeps the filters; a bad `q`, `group` or cursor is 422. A cancelled
// drop's refunds carry the references of what they give back.
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { createApiClient } from "../../../client";
import { toProblem, unwrap } from "../../../problem";
import { MOCK_BASE_URL } from "../../index";
import { setupMockServer } from "../../node";
import { dropCode } from "../drops/fixtures";
import { FIXTURE_IDS, createSample } from "../sample";
import { cancelledDropLedger } from "./fixtures";
import { LEDGER_PAGE } from "./handlers";

const NOW = new Date("2026-11-28T09:00:00.000Z");
const mock = setupMockServer({ now: () => NOW });
beforeAll(() => mock.listen());
afterEach(() => mock.reset());
afterAll(() => mock.close());

const api = createApiClient({
  baseUrl: MOCK_BASE_URL,
  getToken: () => "mock-access-token-for-tests",
});
type Query = {
  group?: "TOPUP" | "ENTRY" | "BID" | "REFUND" | "OTHER";
  q?: string;
  cursor?: string;
};
const ledger = (query: Query = {}) => unwrap(api.GET("/wallet/ledger", { params: { query } }));
const refusal = (query: Query) =>
  ledger(query).then(
    () => null,
    (error: unknown) => toProblem(error).code,
  );
const galaxy = dropCode(FIXTURE_IDS.galaxy);

describe("GET /wallet/ledger's filters (mock, B24)", () => {
  it("group keeps one group; OTHER is its own", async () => {
    const bids = await ledger({ group: "BID" });
    expect(bids.items.length).toBeGreaterThan(0);
    expect(bids.items.every((item) => item.group === "BID")).toBe(true);
    expect((await ledger({ group: "TOPUP" })).items.every((item) => item.group === "TOPUP")).toBe(
      true,
    );
  });

  it("q keeps a reference prefix, ignoring case, or a whole drop code's entries", async () => {
    const short = galaxy.slice(3);
    const prefix = await ledger({ q: `drp-${short.toLowerCase()}-b0` });
    expect(prefix.items.map((item) => item.reference)).toEqual(
      expect.arrayContaining([`DRP-${short}-B01`, `DRP-${short}-B04`]),
    );
    expect(prefix.items.every((item) => item.reference.startsWith(`DRP-${short}-B0`))).toBe(true);
    const byCode = await ledger({ q: short });
    expect(byCode.items.length).toBe(5); // the entry and four bids
    expect(byCode.items.every((item) => item.dropCode === galaxy)).toBe(true);
    expect((await ledger({ q: "DR-7K" })).items).toEqual([]);
  });

  it("a q outside 1–32 letters, digits and -, an unknown group or a bad cursor is VALIDATION", async () => {
    expect(await refusal({ q: "DRP 7K" })).toBe("VALIDATION");
    expect(await refusal({ q: "#3" })).toBe("VALIDATION");
    expect(await refusal({ q: "ሰላም" })).toBe("VALIDATION");
    expect(await refusal({ group: "MONEY" as never })).toBe("VALIDATION");
    expect(await refusal({ cursor: "nope" })).toBe("VALIDATION");
  });

  it("pages of 50, the next one from nextCursor with the same filters", async () => {
    const base = mock.db.ledger.at(-1)!;
    for (let i = 0; i < 60; i++)
      mock.db.ledger.push({
        ...structuredClone(base),
        id: `e0000000-0000-4000-8000-9${String(i).padStart(11, "0")}`,
      });
    const first = await ledger({ group: "TOPUP" });
    expect(first.items).toHaveLength(LEDGER_PAGE);
    const second = await ledger({ group: "TOPUP", cursor: first.nextCursor! });
    expect(second.items.length).toBeGreaterThan(0);
    expect(second.nextCursor).toBeNull();
    expect([...first.items, ...second.items].every((item) => item.group === "TOPUP")).toBe(true);
  });

  it("a cancelled drop's refunds give back the entry and each bid, with their references, and net to zero", async () => {
    const rows = cancelledDropLedger(createSample(NOW), mock.db.wallet.balanceSantim);
    mock.db.ledger.unshift(...rows);
    const refunds = (await ledger({ group: "REFUND" })).items;
    const short = dropCode(FIXTURE_IDS.cancelled).slice(3);
    expect(refunds.map((item) => [item.type, item.reference, item.bidNumber])).toEqual([
      ["DROP_CANCEL_REFUND", `DRP-${short}-B02`, 2],
      ["DROP_CANCEL_REFUND", `DRP-${short}-B01`, 1],
      ["ENTRY_FEE_REFUND", `DRP-${short}-E`, null],
    ]);
    expect(rows.reduce((sum, row) => sum + row.amountSantim, 0)).toBe(0);
  });
});
