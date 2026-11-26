// Money: the top-up orders, the one place a balance moves (`book`), and the ledger's labels.
import type { components } from "../../../schema";
import type { Fixtures } from "../../fixtures";
import type { MockDb } from "../../store";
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
  },
  am: {
    topup: () => "ሙሌት · telebirr",
    entry: (product: string) => `የመግቢያ ክፍያ · ${product}`,
    bid: (n: number, product: string) => `ቢድ #${n} · ${product}`,
  },
};

export function ledgerEntry(row: LedgerRow, locale: S["Preferences"]["locale"]): S["LedgerEntry"] {
  const labels = locale === "am" ? LABELS.am : LABELS.en;
  const { labelOf, ...entry } = row;
  const label =
    labelOf.kind === "topup"
      ? labels.topup()
      : labelOf.kind === "entry"
        ? labels.entry(labelOf.product)
        : labels.bid(labelOf.n, labelOf.product);
  return { ...entry, label };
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
