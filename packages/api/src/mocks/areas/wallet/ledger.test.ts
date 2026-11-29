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
import { cancelledDropLedger, type LedgerRow } from "./fixtures";
import { LEDGER_PAGE } from "./handlers";
import { ledgerEntry } from "./store";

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
    const topups = mock.db.ledger.filter(
      (row) => row.type === "TOPUP_CREDIT" || row.type === "TEST_CREDIT",
    ).length;
    const first = await ledger({ group: "TOPUP" });
    expect(first.items).toHaveLength(LEDGER_PAGE);
    const second = await ledger({ group: "TOPUP", cursor: first.nextCursor! });
    expect(second.items).toHaveLength(topups - LEDGER_PAGE);
    expect(second.nextCursor).toBeNull();
    expect([...first.items, ...second.items].every((item) => item.group === "TOPUP")).toBe(true);
  });

  it("a cancelled drop's refunds give back the entry and each bid, with their references, and net to zero", async () => {
    const rows = cancelledDropLedger(createSample(NOW), mock.db.wallet.balanceSantim);
    mock.db.ledger.unshift(...rows);
    const refunds = (await ledger({ group: "REFUND" })).items;
    const short = dropCode(FIXTURE_IDS.cancelled).slice(3);
    // The labels are drop-backend's (app/core/ledger_labels.py; contract-keeper C3).
    expect(refunds.map((item) => [item.type, item.reference, item.bidNumber, item.label])).toEqual([
      ["DROP_CANCEL_REFUND", `DRP-${short}-B02`, 2, "Refund for bid #2 · Galaxy A17"],
      ["DROP_CANCEL_REFUND", `DRP-${short}-B01`, 1, "Refund for bid #1 · Galaxy A17"],
      ["ENTRY_FEE_REFUND", `DRP-${short}-E`, null, "Entry fee back · Galaxy A17"],
    ]);
    expect(rows.reduce((sum, row) => sum + row.amountSantim, 0)).toBe(0);
  });
});

// 0.13.12 (B24): a ledger row with no drop has none of the drop's fields, and its reference is `TB-`, `DEMO-` or `ADJ-`
// and 6 upper-case hex characters. ajv only checks the pattern (and the three nullable fields), so the exact values are
// pinned here (main's review M4, kept beside F34a's filters: contract-keeper C5).
const noDropRow = (over: Partial<LedgerRow>): LedgerRow => ({
  id: "e0000000-0000-4000-8000-00000000a1b2",
  type: "TOPUP_CREDIT",
  amountSantim: 5000,
  balanceAfterSantim: 5000,
  createdAt: "2026-11-28T09:00:00.000Z",
  dropId: null,
  labelOf: { kind: "topup" },
  ...over,
});
const noDrop = { dropId: null, dropCode: null, productName: null, bidNumber: null };

describe("ledger rows with no drop (0.13.12)", () => {
  it("a top-up: TB- and its last 6 hex characters, upper case; no drop fields", () => {
    expect(ledgerEntry(noDropRow({}), "en")).toMatchObject({
      group: "TOPUP",
      reference: "TB-00A1B2",
      ...noDrop,
    });
  });

  it("an adjustment: ADJ- and the same tail, in the OTHER group", () => {
    expect(
      ledgerEntry(noDropRow({ type: "ADMIN_ADJUSTMENT", amountSantim: -100 }), "en"),
    ).toMatchObject({
      group: "OTHER",
      reference: "ADJ-00A1B2",
      ...noDrop,
    });
    // drop-backend's label for one (app/core/ledger_labels.py).
    expect(
      ledgerEntry(
        noDropRow({ type: "ADMIN_ADJUSTMENT", amountSantim: 500, labelOf: { kind: "adjustment" } }),
        "en",
      ).label,
    ).toBe("Balance correction");
  });

  it("demo money keeps its own reference (the sign-up credit's)", () => {
    expect(
      ledgerEntry(
        noDropRow({ type: "TEST_CREDIT", reference: "DEMO-7F2A9C", labelOf: { kind: "demo" } }),
        "en",
      ),
    ).toMatchObject({ group: "TOPUP", reference: "DEMO-7F2A9C", ...noDrop });
  });
});
