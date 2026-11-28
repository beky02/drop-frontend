// H2's history as a story (F34a plan D6, D7): the ledger's rows, newest first, split into Addis days, with each drop's
// runs folded. Pure: no React, no clock (the screen decides "Today" and "Yesterday" from the day keys).
// - Consecutive BID_DEBIT rows of one drop on one day (two or more) fold into "Bids #lo–hi": their total, the newest
//   one's time, and their references ("DRP-XXXXX-B01, B02"; "DRP-XXXXX-B01…B03" for more). A row of another drop
//   between them breaks the fold.
// - Consecutive DROP_CANCEL_REFUND and ENTRY_FEE_REFUND rows of one drop on one day (two or more) fold into one refund:
//   their total, whether the entry came back, and how many bids did. A DISPUTE_REFUND stays a single row.
// Every total is the rows' santim summed (rule 3); the screen formats it once.
import type { Schemas } from "@drop/api";

export type LedgerItem = Schemas["LedgerEntry"];

export type LedgerRow =
  | { kind: "single"; entry: LedgerItem }
  | {
      kind: "bids";
      /** Newest first, as listed. */
      entries: LedgerItem[];
      product: string;
      /** The lowest and highest bid numbers. */
      from: number;
      to: number;
      totalSantim: number;
      /** The newest row's time. */
      createdAt: string;
      /** "DRP-7K2Q9-B01, B02" or "DRP-7K2Q9-B01…B03". */
      references: string;
    }
  | {
      kind: "refund";
      entries: LedgerItem[];
      product: string;
      /** The entry fee came back too. */
      entry: boolean;
      /** How many bids came back. */
      bids: number;
      totalSantim: number;
      createdAt: string;
    };

export interface LedgerDay {
  /** The Addis calendar day, `YYYY-MM-DD`. */
  key: string;
  rows: LedgerRow[];
}

/** Addis Ababa's calendar day of an instant (the phone's zone never counts). */
const ADDIS_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Addis_Ababa",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
export const addisDayKey = (iso: string) => ADDIS_DAY.format(new Date(iso));

const CANCEL_REFUNDS: ReadonlySet<LedgerItem["type"]> = new Set([
  "DROP_CANCEL_REFUND",
  "ENTRY_FEE_REFUND",
]);

/** The kind of run a row can join: one drop's bids, or one drop's cancel refunds; else none. */
function runOf(entry: LedgerItem): string | null {
  if (!entry.dropCode) return null;
  if (entry.type === "BID_DEBIT") return `bid:${entry.dropCode}`;
  if (CANCEL_REFUNDS.has(entry.type)) return `refund:${entry.dropCode}`;
  return null;
}

const suffix = (reference: string) => reference.slice(reference.lastIndexOf("-") + 1);

function fold(run: LedgerItem[]): LedgerRow {
  const first = run[0]!;
  if (run.length < 2) return { kind: "single", entry: first };
  const totalSantim = run.reduce((sum, entry) => sum + entry.amountSantim, 0);
  const product = first.productName ?? "";
  if (first.type === "BID_DEBIT") {
    const byNumber = [...run].sort((a, b) => (a.bidNumber ?? 0) - (b.bidNumber ?? 0));
    const low = byNumber[0]!;
    const high = byNumber.at(-1)!;
    const references =
      byNumber.length === 2
        ? `${low.reference}, ${suffix(high.reference)}`
        : `${low.reference}…${suffix(high.reference)}`;
    return {
      kind: "bids",
      entries: run,
      product,
      from: low.bidNumber ?? 0,
      to: high.bidNumber ?? 0,
      totalSantim,
      createdAt: first.createdAt,
      references,
    };
  }
  return {
    kind: "refund",
    entries: run,
    product,
    entry: run.some((entry) => entry.type === "ENTRY_FEE_REFUND"),
    bids: run.filter((entry) => entry.type === "DROP_CANCEL_REFUND").length,
    totalSantim,
    createdAt: first.createdAt,
  };
}

/** The ledger's rows (newest first) as Addis days of folded rows (plan D6). */
export function groupLedger(items: readonly LedgerItem[]): LedgerDay[] {
  const days: LedgerDay[] = [];
  let run: LedgerItem[] = [];
  let runKey: string | null = null;
  let day: LedgerDay | null = null;
  const close = () => {
    if (run.length > 0 && day) day.rows.push(fold(run));
    run = [];
    runKey = null;
  };
  for (const entry of items) {
    const key = addisDayKey(entry.createdAt);
    if (!day || day.key !== key) {
      close();
      day = { key, rows: [] };
      days.push(day);
    }
    const joins = runOf(entry);
    if (joins !== null && joins === runKey) {
      run.push(entry);
      continue;
    }
    close();
    if (joins === null) day.rows.push({ kind: "single", entry });
    else {
      run = [entry];
      runKey = joins;
    }
  }
  close();
  return days;
}
