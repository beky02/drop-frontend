// F30a AC1: the smart button's priority — claim > live outbid > demo low > find a drop (the owner, 27 Nov 2026,
// money-copy §7); a leading or zero-bid live row never shows; nothing after 1 and 2 while top-ups are on (phase 2's
// lines aren't approved); it waits for what it doesn't know yet.
import { describe, expect, it } from "vitest";
import { isDemoLow, smartButton, waitsOnWinner, type SmartButtonInputs } from "./smart-button";

type Row = NonNullable<SmartButtonInputs["activeRows"]>[number];
let n = 0;
const row = (over: Omit<Partial<Row>, "mine"> & { mine?: Partial<Row["mine"]> } = {}): Row => {
  n += 1;
  const { mine, ...rest } = over;
  return {
    dropId: `d0000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    code: `DR-${n}`,
    status: "LIVE",
    deadlineAt: "2026-11-27T10:00:47.000Z",
    product: {
      name: `Drop ${n}`,
      image: "https://cdn.drop.test/products/drop.png",
      imageSmall: null,
      category: "PHONE",
      referencePriceSantim: null,
    },
    mine: {
      bidsUsed: 4,
      maxBids: 10,
      spentSantim: 2800,
      maxSpendSantim: 16800,
      isLeader: false,
      nextFeeSantim: 1000,
      ...mine,
    },
    ...rest,
  };
};
const claim = {
  dropId: "c0000000-0000-4000-8000-000000000001",
  code: "DR-CLAIM",
  productName: "Air fryer, 3.5 L",
  status: "UNCLAIMED",
  claimDeadline: "2026-11-30T09:00:00.000Z",
} as const;
const base: SmartButtonInputs = {
  pendingClaim: null,
  activeRows: [],
  balanceSantim: 8500,
  cheapestFeeSantim: 1000,
  topup: false,
  demo: true,
};

describe("isDemoLow: priority 3's rule on its own (H1 Wallet reads it too, F34b)", () => {
  const low = { balanceSantim: 500, cheapestFeeSantim: 1_000, topup: false, demo: true };
  it("low in phase 1 when the balance can't cover the cheapest open entry; an equal balance covers it", () => {
    expect(isDemoLow(low)).toBe(true);
    expect(isDemoLow({ ...low, balanceSantim: 1_000 })).toBe(false);
  });
  it("never with real money, with top-ups on, or while either figure is unknown", () => {
    expect(isDemoLow({ ...low, demo: false })).toBe(false);
    expect(isDemoLow({ ...low, topup: true })).toBe(false);
    expect(isDemoLow({ ...low, balanceSantim: undefined })).toBe(false);
    expect(isDemoLow({ ...low, cheapestFeeSantim: undefined })).toBe(false);
    expect(isDemoLow({ ...low, cheapestFeeSantim: null })).toBe(false);
  });
});

describe("smartButton (F30a AC1)", () => {
  it("1. a prize to claim comes first, even with an outbid live drop and a low balance", () => {
    expect(
      smartButton({ ...base, pendingClaim: claim, activeRows: [row()], balanceSantim: 0 }),
    ).toEqual({
      kind: "claim",
      dropId: claim.dropId,
      code: claim.code, // linked by its code (F41)
      productName: "Air fryer, 3.5 L",
      status: "UNCLAIMED",
    });
  });

  it("2. then a live drop the user bid in and was outbid in, over a low balance", () => {
    const outbid = row();
    expect(smartButton({ ...base, activeRows: [outbid], balanceSantim: 0 })).toEqual({
      kind: "outbid",
      dropId: outbid.dropId,
      code: outbid.code, // linked by its code (F41)
      productName: outbid.product.name,
    });
  });

  it("a leading row, a zero-bid row or a row that isn't live is never urgent", () => {
    const rows = [
      row({ mine: { isLeader: true } }),
      row({ mine: { bidsUsed: 0 } }),
      row({ status: "SCHEDULED" }),
      row({ status: "PAUSED" }),
    ];
    expect(smartButton({ ...base, activeRows: rows })).toEqual({
      kind: "find",
      balanceSantim: 8500,
    });
  });

  it("3. phase 1: the balance can't cover the cheapest open entry → demo balance used up", () => {
    expect(smartButton({ ...base, balanceSantim: 999 })).toEqual({ kind: "demoLow" });
    // Equal covers it (the owner's rule).
    expect(smartButton({ ...base, balanceSantim: 1000 })).toEqual({
      kind: "find",
      balanceSantim: 1000,
    });
  });

  it("4. phase 1, otherwise (or no open drop to price against) → find a drop", () => {
    expect(smartButton(base)).toEqual({ kind: "find", balanceSantim: 8500 });
    expect(smartButton({ ...base, balanceSantim: 0, cheapestFeeSantim: null })).toEqual({
      kind: "find",
      balanceSantim: 0,
    });
  });

  it("top-ups on (phase 2): nothing after 1 and 2 — the top-up lines aren't approved, the demo lines don't apply", () => {
    expect(smartButton({ ...base, topup: true })).toBeNull();
    expect(smartButton({ ...base, topup: true, balanceSantim: 0 })).toBeNull();
    expect(smartButton({ ...base, topup: true, pendingClaim: claim })?.kind).toBe("claim");
  });

  it("real money with top-ups off (production): no demo-money line, nothing after 1 and 2 (review M1)", () => {
    expect(smartButton({ ...base, demo: false })).toBeNull();
    expect(smartButton({ ...base, demo: false, balanceSantim: 0 })).toBeNull();
    expect(smartButton({ ...base, demo: false, activeRows: [row()] })?.kind).toBe("outbid");
  });

  it("waits for what it doesn't know yet: no lower priority shows while a higher one may still apply", () => {
    expect(smartButton({ ...base, activeRows: undefined })).toBeNull();
    expect(smartButton({ ...base, balanceSantim: undefined })).toBeNull();
    expect(smartButton({ ...base, cheapestFeeSantim: undefined })).toBeNull();
    // A claim is known from /me alone.
    expect(smartButton({ ...base, activeRows: undefined, pendingClaim: claim })?.kind).toBe(
      "claim",
    );
  });

  it("a claim waiting on DROP is still the claim's button, with its status, over an outbid live drop (0.13.26; review Q7)", () => {
    expect(
      smartButton({ ...base, pendingClaim: { ...claim, status: "CALLING" }, activeRows: [row()] }),
    ).toMatchObject({ kind: "claim", status: "CALLING" });
  });

  it("waitsOnWinner: confirm the details or ask for a call back; the rest waits on DROP", () => {
    expect(waitsOnWinner("UNCLAIMED")).toBe(true);
    expect(waitsOnWinner("UNREACHABLE")).toBe(true);
    for (const status of [
      "DETAILS_CONFIRMED",
      "CALLING",
      "CALLBACK_REQUESTED",
      "DELIVERY_AGREED",
      "OUT_FOR_DELIVERY",
    ] as const)
      expect(waitsOnWinner(status), status).toBe(false);
  });
});
