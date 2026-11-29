// Money: the top-up orders, the one place a balance moves (`book`), and the ledger's labels.
import type { components } from "../../../schema";
import type { Fixtures } from "../../fixtures";
import type { MockDb } from "../../store";
import { dropCode } from "../drops/fixtures";
import { mockUuid } from "../kit";
import type { LedgerRow } from "./fixtures";

type S = components["schemas"];

export type TopupOutcome = "PAID" | "FAILED" | "EXPIRED";

export const createStore = () => ({
  topups: {} as Record<string, { order: S["TopupOrder"]; polls: number }>,
  /** How many polls answer PENDING before the order ends (telebirr's payment sheet is still open). */
  topupPendingPolls: 1,
  /** How a top-up ends: PAID credits the balance; FAILED/EXPIRED never do (G4). */
  topupOutcome: "PAID" as TopupOutcome,
});

/** The top-up orders handed out, and the ledger rows so far (the sample's included). */
export const createCounters = (fixtures: Fixtures) => ({
  order: 0,
  ledger: fixtures.ledger.length,
});

/** The design's ledger rows (docs/design/copy wallet.topupRow, entryRow, bidRow); `om` falls back to English. */
const LABELS = {
  en: {
    topup: () => "Top-up · telebirr",
    entry: (product: string) => `Entry fee · ${product}`,
    bid: (n: number, product: string) => `Bid #${n} · ${product}`,
    // drop-backend app/core/ledger_labels.py: an entry refund, a bid's refund (with its number), an adjustment.
    refund: (product: string, n?: number) =>
      n === undefined ? `Entry fee back · ${product}` : `Refund for bid #${n} · ${product}`,
    adjustment: () => "Balance correction",
    demo: () => "Demo money", // drop-backend app/core/ledger_labels.py (0.13.5)
  },
  am: {
    topup: () => "ሙሌት · telebirr",
    entry: (product: string) => `የመግቢያ ክፍያ · ${product}`,
    bid: (n: number, product: string) => `ቢድ #${n} · ${product}`,
    refund: (product: string, n?: number) =>
      n === undefined ? `የተመለሰ የመግቢያ ክፍያ · ${product}` : `የተመለሰ የጨረታ ክፍያ #${n} · ${product}`,
    adjustment: () => "የሂሳብ ማስተካከያ",
    demo: () => "የሙከራ ገንዘብ",
  },
};

/** The history's tab for each type (0.13.0 `LedgerEntry.group`, B24). */
const GROUP: Record<S["LedgerEntry"]["type"], NonNullable<S["LedgerEntry"]["group"]>> = {
  TOPUP_CREDIT: "TOPUP",
  TEST_CREDIT: "TOPUP",
  ENTRY_FEE_DEBIT: "ENTRY",
  BID_DEBIT: "BID",
  ENTRY_FEE_REFUND: "REFUND",
  DROP_CANCEL_REFUND: "REFUND",
  DISPUTE_REFUND: "REFUND",
  ADMIN_ADJUSTMENT: "OTHER",
};

/**
 * A drop row's 0.13.0 fields (B24): `DRP-<code>-E` for an entry, `DRP-<code>-B04` for bid 4; a refund the reference of
 * what it gives back (the contract: one DROP_CANCEL_REFUND per bid, with that bid's reference).
 */
function dropFields(row: LedgerRow): Partial<S["LedgerEntry"]> {
  const { labelOf, dropId } = row;
  if (
    !dropId ||
    labelOf.kind === "topup" ||
    labelOf.kind === "demo" ||
    labelOf.kind === "adjustment"
  )
    return {};
  const code = dropCode(dropId);
  const short = code.slice(3);
  if (labelOf.kind === "refund") {
    return {
      dropCode: code,
      productName: labelOf.product,
      bidNumber: labelOf.n ?? null,
      reference:
        labelOf.n === undefined
          ? `DRP-${short}-E`
          : `DRP-${short}-B${String(labelOf.n).padStart(2, "0")}`,
    };
  }
  return labelOf.kind === "entry"
    ? { dropCode: code, productName: labelOf.product, bidNumber: null, reference: `DRP-${short}-E` }
    : {
        dropCode: code,
        productName: labelOf.product,
        bidNumber: labelOf.n,
        reference: `DRP-${short}-B${String(labelOf.n).padStart(2, "0")}`,
      };
}

export function ledgerEntry(row: LedgerRow, locale: S["Preferences"]["locale"]): S["LedgerEntry"] {
  const labels = locale === "am" ? LABELS.am : LABELS.en;
  const { labelOf, ...entry } = row;
  const label =
    labelOf.kind === "topup"
      ? labels.topup()
      : labelOf.kind === "demo"
        ? labels.demo()
        : labelOf.kind === "entry"
          ? labels.entry(labelOf.product)
          : labelOf.kind === "refund"
            ? labels.refund(labelOf.product, labelOf.n)
            : labelOf.kind === "adjustment"
              ? labels.adjustment()
              : labels.bid(labelOf.n, labelOf.product);
  // 0.13.12 (B24): every field is sent. A row with no drop has none of its fields, and its reference is a
  // `TB-`/`DEMO-`/`ADJ-` and the last 6 hex characters of what it refers to (here, the row's own id).
  const tail = row.id.replace(/-/g, "").slice(-6).toUpperCase();
  const reference =
    row.reference ??
    (entry.type === "TOPUP_CREDIT"
      ? `TB-${tail}`
      : entry.type === "TEST_CREDIT"
        ? `DEMO-${tail}`
        : `ADJ-${tail}`);
  return {
    ...entry,
    group: GROUP[entry.type],
    reference,
    dropCode: null,
    productName: null,
    bidNumber: null,
    ...dropFields(row),
    label,
  };
}

/** Moves money and keeps the ledger, today's and this month's spend in step. Positive = credit. */
export function book(
  db: MockDb,
  now: Date,
  type: S["LedgerEntry"]["type"],
  amountSantim: number,
  labelOf: LedgerRow["labelOf"],
  dropId: string | null = null,
) {
  db.wallet.balanceSantim += amountSantim;
  if (amountSantim < 0) {
    db.me.limits.todaySpentSantim -= amountSantim;
    db.me.limits.monthSpentSantim -= amountSantim;
  }
  db.counters.ledger += 1;
  db.ledger.unshift({
    id: mockUuid("e", db.counters.ledger),
    type,
    amountSantim,
    balanceAfterSantim: db.wallet.balanceSantim,
    createdAt: now.toISOString(),
    dropId,
    labelOf,
  });
}
