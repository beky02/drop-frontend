// 0.13.12 (B24): a ledger row with no drop has none of the drop's fields, and its reference is `TB-`, `DEMO-` or `ADJ-`
// and 6 upper-case hex characters. ajv only checks the pattern (and the three nullable fields), so pin the exact
// values here (review M4).
import { describe, expect, it } from "vitest";
import type { LedgerRow } from "./fixtures";
import { ledgerEntry } from "./store";

const row = (over: Partial<LedgerRow>): LedgerRow => ({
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
    expect(ledgerEntry(row({}), "en")).toMatchObject({
      group: "TOPUP",
      reference: "TB-00A1B2",
      ...noDrop,
    });
  });

  it("an adjustment: ADJ- and the same tail, in the OTHER group", () => {
    expect(ledgerEntry(row({ type: "ADMIN_ADJUSTMENT", amountSantim: -100 }), "en")).toMatchObject({
      group: "OTHER",
      reference: "ADJ-00A1B2",
      ...noDrop,
    });
  });

  it("demo money keeps its own reference (the sign-up credit's)", () => {
    expect(
      ledgerEntry(
        row({ type: "TEST_CREDIT", reference: "DEMO-7F2A9C", labelOf: { kind: "demo" } }),
        "en",
      ),
    ).toMatchObject({ group: "TOPUP", reference: "DEMO-7F2A9C", ...noDrop });
  });
});
