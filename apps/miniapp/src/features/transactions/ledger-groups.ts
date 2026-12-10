// H2's history as a story (F34a plan D6, D7; F105 plan D1): the ledger's rows, newest first, split into Addis days, with
// each drop's runs folded. Pure: no React, no clock (the screen decides "Today" and "Yesterday" from the day keys).
// - Consecutive BID_DEBIT rows of one drop in the same clock minute (two or more; the owner's row-11 board: "Bids #1–2"
//   at 7:53, then Bid #3 at 7:56 and Bid #4 at 7:58 on their own) fold into "Bids #lo–hi": their total, the newest one's
//   time, and their references ("DRP-XXXXX-B01, B02"; "DRP-XXXXX-B01…B03" for more). A row of another drop between them,
//   or the next minute, breaks the fold. Addis is a whole number of hours from UTC, so its minutes are UTC's.
// - Consecutive DROP_CANCEL_REFUND and ENTRY_FEE_REFUND rows of one drop on one day fold into one refund, "entry + N
//   bids", only when the entry refund is in the run: their total and how many bids came back. Bid refunds without it (a
//   search by bid reference, a page cut, a free drop) stay single rows, so the line never claims an entry (review S2).
//   A DISPUTE_REFUND stays a single row.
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
      /** The entry refund and the bid refunds, newest first, as listed. */
      entries: LedgerItem[];
      product: string;
      /** How many bids came back (with the entry). */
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

/** The clock minute of an instant, as a number (the same in Addis as in UTC: a whole-hour offset). */
const minuteOf = (iso: string) => Math.floor(Date.parse(iso) / 60_000);

/** The kind of run a row can join: one drop's bids in one minute, or one drop's cancel refunds; else none. */
function runOf(entry: LedgerItem): string | null {
  if (!entry.dropCode) return null;
  if (entry.type === "BID_DEBIT") return `bid:${entry.dropCode}:${minuteOf(entry.createdAt)}`;
  if (CANCEL_REFUNDS.has(entry.type)) return `refund:${entry.dropCode}`;
  return null;
}

const suffix = (reference: string) => reference.slice(reference.lastIndexOf("-") + 1);

function fold(run: LedgerItem[]): LedgerRow[] {
  const first = run[0]!;
  const singles = () => run.map((entry): LedgerRow => ({ kind: "single", entry }));
  if (run.length < 2) return singles();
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
    return [
      {
        kind: "bids",
        entries: run,
        product,
        from: low.bidNumber ?? 0,
        to: high.bidNumber ?? 0,
        totalSantim,
        createdAt: first.createdAt,
        references,
      },
    ];
  }
  if (!run.some((entry) => entry.type === "ENTRY_FEE_REFUND")) return singles();
  return [
    {
      kind: "refund",
      entries: run,
      product,
      bids: run.filter((entry) => entry.type === "DROP_CANCEL_REFUND").length,
      totalSantim,
      createdAt: first.createdAt,
    },
  ];
}

/** The ledger's rows (newest first) as Addis days of folded rows (plan D6). */
export function groupLedger(items: readonly LedgerItem[]): LedgerDay[] {
  const days: LedgerDay[] = [];
  let run: LedgerItem[] = [];
  let runKey: string | null = null;
  let day: LedgerDay | null = null;
  const close = () => {
    if (run.length > 0 && day) day.rows.push(...fold(run));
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
