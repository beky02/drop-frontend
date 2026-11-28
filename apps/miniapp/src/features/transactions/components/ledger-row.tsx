"use client";

// One line of the history (V2Wallet, V2Transactions; F34a): its icon by group, the app's own title (the approved row
// lines; the server's `label` for an adjustment or a top-up), the time and the reference, and the amount: spend
// "−ETB 8" in text colour, a credit "+ETB 100" in green, from the API's santim formatted once (rule 3). A fold (a drop's
// bids, or a cancelled drop's refunds) is a button that opens into its single rows (plan D6).
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { useId, useState, type ReactNode } from "react";
import type { LedgerItem, LedgerRow } from "../ledger-groups";

type Icon = "top" | "entry" | "bid" | "refund" | "other";

const TILE: Record<Icon, string> = {
  top: "bg-green-tint text-green-text",
  entry: "bg-indigo-tint text-text",
  bid: "bg-line-soft text-text-2",
  refund: "bg-green-tint text-green-text",
  other: "bg-line-soft text-text-2",
};
const PATHS: Record<Icon, ReactNode> = {
  top: <path d="M12 5v14M5 12h14" />,
  entry: (
    <>
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
    </>
  ),
  bid: <path d="M12 19V5M6 11l6-6 6 6" />,
  refund: (
    <>
      <path d="M4 12a8 8 0 1 0 2.3-5.7" />
      <path d="M4 4v4h4" />
    </>
  ),
  other: <path d="M5 12h14" />,
};

const iconOf = (entry: LedgerItem): Icon =>
  entry.group === "TOPUP"
    ? "top"
    : entry.group === "ENTRY"
      ? "entry"
      : entry.group === "BID"
        ? "bid"
        : entry.group === "REFUND"
          ? "refund"
          : "other";

function Tile({ icon }: { icon: Icon }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-9 shrink-0 items-center justify-center rounded-md ${TILE[icon]}`}
    >
      <svg
        width={16}
        height={16}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {PATHS[icon]}
      </svg>
    </span>
  );
}

/** A single entry's title (plan D4): the approved line for its type, the server's `label` where there is none. */
export function useEntryTitle() {
  const t = useT("transactions");
  return (entry: LedgerItem): string => {
    const product = entry.productName;
    switch (entry.type) {
      case "TEST_CREDIT":
        return t("rowDemo");
      case "ENTRY_FEE_DEBIT":
        return product ? t("rowEntry", { product }) : entry.label;
      case "BID_DEBIT":
        return product && entry.bidNumber
          ? t("rowBid", { n: String(entry.bidNumber), product })
          : entry.label;
      case "ENTRY_FEE_REFUND":
      case "DROP_CANCEL_REFUND":
      case "DISPUTE_REFUND":
        return product ? t("rowRefund", { product }) : entry.label;
      default:
        return entry.label;
    }
  };
}

/** "+ETB 100" (a credit) or "−ETB 8" (spend), from signed santim. */
export function useSignedEtb() {
  const t = useT("transactions");
  const etb = useFormatEtb();
  return (santim: number) =>
    santim > 0 ? t("credit", { amount: etb(santim) }) : t("debit", { amount: etb(-santim) });
}

function Line({
  icon,
  title,
  sub,
  santim,
}: {
  icon: Icon;
  title: string;
  sub: string;
  santim: number;
}) {
  const signed = useSignedEtb();
  return (
    <>
      <Tile icon={icon} />
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-body-s font-bold break-words text-text">{title}</span>
        <span className="block text-caption break-words text-text-3">{sub}</span>
      </span>
      <span
        className={`shrink-0 text-body-s font-bold tabular-nums ${santim > 0 ? "text-green-text" : "text-text"}`}
      >
        {signed(santim)}
      </span>
    </>
  );
}

const ROW = "flex min-h-18 w-full items-center gap-s-5 px-s-6 py-s-4";

function SingleRow({ entry, nested = false }: { entry: LedgerItem; nested?: boolean }) {
  const t = useT("transactions");
  const formatDate = useFormatDate();
  const title = useEntryTitle();
  return (
    <div className={`${ROW} ${nested ? "bg-paper pl-s-10" : ""}`}>
      <Line
        icon={iconOf(entry)}
        title={title(entry)}
        sub={t("withRef", { time: formatDate(entry.createdAt, "clock"), ref: entry.reference })}
        santim={entry.amountSantim}
      />
    </div>
  );
}

/** One row of the list: a single entry, or a fold that opens into its entries. */
export function LedgerRowView({ row }: { row: LedgerRow }) {
  const t = useT("transactions");
  const formatDate = useFormatDate();
  const [open, setOpen] = useState(false);
  const id = useId();
  if (row.kind === "single") return <SingleRow entry={row.entry} />;
  const time = formatDate(row.createdAt, "clock");
  const title =
    row.kind === "bids"
      ? t("rowBids", { range: `#${row.from}–${row.to}`, product: row.product })
      : t("rowRefund", { product: row.product });
  const sub =
    row.kind === "bids"
      ? t("withRef", { time, ref: row.references })
      : t("withRef", { time, ref: t("refundSub", { bids: row.bids }) });
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-rows`}
        onClick={() => setOpen((value) => !value)}
        className={`${ROW} focus-ring`}
      >
        <Line
          icon={row.kind === "bids" ? "bid" : "refund"}
          title={title}
          sub={sub}
          santim={row.totalSantim}
        />
      </button>
      <div id={`${id}-rows`} hidden={!open}>
        {open
          ? row.entries.map((entry) => <SingleRow key={entry.id} entry={entry} nested />)
          : null}
      </div>
    </>
  );
}
