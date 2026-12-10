// F34a AC 2, F105 AC 3–4: the history's folds and days (F34a plan D6, D7; F105 plan D1). Adjacent bids of one drop in
// the same minute fold to "Bids #1–2" with their sum (the owner's row-11 board); a minute apart, or a bid of another drop
// between them, they stay single rows; a cancelled drop's refunds fold to entry + N bids; days split in Addis time,
// never the phone's.
import type { Schemas } from "@drop/api";
import { describe, expect, it } from "vitest";
import { addisDayKey, groupLedger, type LedgerItem } from "./ledger-groups";

type Type = Schemas["LedgerEntry"]["type"];
let next = 0;
function row(
  type: Type,
  amountSantim: number,
  createdAt: string,
  code: string | null,
  bidNumber: number | null = null,
): LedgerItem {
  next += 1;
  const short = code?.slice(3);
  const reference = code
    ? bidNumber === null
      ? `DRP-${short}-E`
      : `DRP-${short}-B${String(bidNumber).padStart(2, "0")}`
    : `TB-${String(next).padStart(6, "0")}`;
  const group =
    type === "BID_DEBIT"
      ? "BID"
      : type === "ENTRY_FEE_DEBIT"
        ? "ENTRY"
        : type.endsWith("REFUND")
          ? "REFUND"
          : type === "ADMIN_ADJUSTMENT"
            ? "OTHER"
            : "TOPUP";
  return {
    id: `e0000000-0000-4000-8000-${String(next).padStart(12, "0")}`,
    type,
    amountSantim,
    balanceAfterSantim: 0,
    createdAt,
    label: "label",
    dropId: code ? "d0000000-0000-4000-8000-000000000001" : null,
    group,
    reference,
    dropCode: code,
    productName: code ? (code === "DR-7K2Q9" ? "Galaxy A17" : "Tecno Spark 30") : null,
    bidNumber,
  };
}
const A = "DR-7K2Q9";
const B = "DR-4P7ZK";
// Addis is UTC+3: 16:53Z is 7:53 PM there. `hhmm` may carry seconds ("16:53:40").
const at = (hhmm: string, day = "2026-11-28") =>
  `${day}T${hhmm.length === 5 ? `${hhmm}:00` : hhmm}.000Z`;

describe("the history's folds (F34a AC 2)", () => {
  it("two adjacent bids of one drop in the same minute fold to Bids #1–2, with their sum, the newest time and both references", () => {
    const [day] = groupLedger([
      row("BID_DEBIT", -300, at("16:53:40"), A, 2),
      row("BID_DEBIT", -200, at("16:53:05"), A, 1),
      row("ENTRY_FEE_DEBIT", -1000, at("16:49"), A),
    ]);
    expect(day!.rows).toHaveLength(2);
    const fold = day!.rows[0]!;
    expect(fold).toMatchObject({
      kind: "bids",
      from: 1,
      to: 2,
      totalSantim: -500,
      createdAt: at("16:53:40"),
      references: "DRP-7K2Q9-B01, B02",
      product: "Galaxy A17",
    });
    expect(day!.rows[1]).toMatchObject({ kind: "single" });
  });

  it("the board's story: bids a few minutes apart stay single rows, the two in one minute fold (F105 plan D1)", () => {
    const [day] = groupLedger([
      row("BID_DEBIT", -800, at("16:58:12"), A, 4),
      row("BID_DEBIT", -500, at("16:56:30"), A, 3),
      row("BID_DEBIT", -300, at("16:53:41"), A, 2),
      row("BID_DEBIT", -200, at("16:53:02"), A, 1),
      row("ENTRY_FEE_DEBIT", -1000, at("16:49"), A),
    ]);
    expect(day!.rows.map((r) => (r.kind === "bids" ? `bids ${r.from}–${r.to}` : r.kind))).toEqual([
      "single",
      "single",
      "bids 1–2",
      "single",
    ]);
    expect(day!.rows[2]).toMatchObject({ totalSantim: -500, references: "DRP-7K2Q9-B01, B02" });
  });

  it("the same minute is the clock's: 16:52:59 and 16:53:01 are two seconds apart but two minutes, so no fold", () => {
    const [day] = groupLedger([
      row("BID_DEBIT", -300, at("16:53:01"), A, 2),
      row("BID_DEBIT", -200, at("16:52:59"), A, 1),
    ]);
    expect(day!.rows.map((r) => r.kind)).toEqual(["single", "single"]);
  });

  it("three or more in one minute read from…to, the references first…last", () => {
    const [day] = groupLedger([
      row("BID_DEBIT", -500, at("18:13:50"), B, 3),
      row("BID_DEBIT", -300, at("18:13:20"), B, 2),
      row("BID_DEBIT", -200, at("18:13:01"), B, 1),
    ]);
    expect(day!.rows[0]).toMatchObject({
      kind: "bids",
      from: 1,
      to: 3,
      totalSantim: -1000,
      references: "DRP-4P7ZK-B01…B03",
    });
  });

  it("a bid of another drop between them breaks the fold; one bid alone stays a single row", () => {
    const [day] = groupLedger([
      row("BID_DEBIT", -300, at("16:53"), A, 2),
      row("BID_DEBIT", -200, at("16:52"), B, 1),
      row("BID_DEBIT", -200, at("16:51"), A, 1),
    ]);
    expect(day!.rows.map((r) => r.kind)).toEqual(["single", "single", "single"]);
  });

  it("a cancelled drop's refunds fold to one refund: the entry and N bids, with their total", () => {
    const [day] = groupLedger([
      row("DROP_CANCEL_REFUND", 300, at("17:40"), A, 2),
      row("DROP_CANCEL_REFUND", 200, at("17:40"), A, 1),
      row("ENTRY_FEE_REFUND", 1000, at("17:40"), A),
    ]);
    expect(day!.rows).toEqual([
      expect.objectContaining({
        kind: "refund",
        bids: 2,
        totalSantim: 1500,
        product: "Galaxy A17",
      }),
    ]);
  });

  it("bid refunds without their entry refund (a search by bid, a page cut, a free drop) stay single rows", () => {
    // The fold's line says "entry + N bids": it is drawn only when the entry came back in the same run (review S2/M2).
    const [day] = groupLedger([
      row("DROP_CANCEL_REFUND", 300, at("17:40"), A, 2),
      row("DROP_CANCEL_REFUND", 200, at("17:40"), A, 1),
    ]);
    expect(day!.rows.map((r) => r.kind)).toEqual(["single", "single"]);
  });

  it("a dispute refund stays its own row; so do top-ups and adjustments", () => {
    const [day] = groupLedger([
      row("DISPUTE_REFUND", 300, at("17:40"), A, 2),
      row("DROP_CANCEL_REFUND", 200, at("17:39"), A, 1),
      row("TOPUP_CREDIT", 10000, at("17:00"), null),
      row("ADMIN_ADJUSTMENT", 500, at("16:00"), null),
    ]);
    expect(day!.rows.map((r) => r.kind)).toEqual(["single", "single", "single", "single"]);
  });

  it("days split in Addis time: 21:30Z on the 27th is the 28th in Addis, 20:30Z is still the 27th", () => {
    expect(addisDayKey("2026-11-27T21:30:00.000Z")).toBe("2026-11-28");
    expect(addisDayKey("2026-11-27T20:30:00.000Z")).toBe("2026-11-27");
    const days = groupLedger([
      row("BID_DEBIT", -300, "2026-11-27T21:30:00.000Z", A, 2),
      row("BID_DEBIT", -200, "2026-11-27T20:30:00.000Z", A, 1),
    ]);
    // The two bids are on two Addis days: no fold across midnight.
    expect(days.map((day) => [day.key, day.rows.length])).toEqual([
      ["2026-11-28", 1],
      ["2026-11-27", 1],
    ]);
  });
});
