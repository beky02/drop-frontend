"use client";

// One line of the history (F34a; restyled to the owner's row-11 boards and DkWallet's panel by F105): its 36 px tile by
// group (the board's hand tap for a bid, the ticket for an entry, the green plus and circular arrow for money in), the
// app's own title (the approved row lines; the server's `label` for an adjustment or a top-up), the time and the
// reference, and the amount: spend "−ETB 8" in ink, a credit "+ETB 100" in green, from the API's santim formatted once
// (rule 3); zero has no sign. A fold (a drop's bids in one minute, or a cancelled drop's refunds) is a button that opens
// into its single rows (F34a plan D6). The reference never breaks inside itself, so it reads (and can be typed into the
// search) whole. `layout`: the phone's rows (a long title ends in "…" after two lines: F105 plan D9) or the desktop
// panel's (full names).
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { useId, useState, type ReactNode } from "react";
import type { LedgerItem, LedgerRow } from "../ledger-groups";
import styles from "./ledger-row.module.css";

type Icon = "top" | "entry" | "bid" | "refund" | "other";
export type RowLayout = "phone" | "desk";

const PATHS: Record<Icon, ReactNode> = {
  top: <path d="M12 5v14M5 12h14" />,
  entry: (
    <>
      <path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z" />
      <path d="M14 7v10" strokeDasharray="2 2.5" />
    </>
  ),
  // The board's hand tap.
  bid: (
    <>
      <path d="M9 11V5a2 2 0 0 1 4 0v6" />
      <path d="M13 9a2 2 0 0 1 4 0v3" />
      <path d="M17 11a2 2 0 0 1 4 0v4a7 7 0 0 1-7 7h-1a7 7 0 0 1-6-3l-3-5a2 2 0 0 1 3-2l2 2" />
    </>
  ),
  refund: (
    <>
      <path d="M4 12a8 8 0 1 0 2.3-5.7" />
      <path d="M4 4v4h4" />
    </>
  ),
  other: <path d="M5 12h14" />,
};

const ICON_OF: Record<LedgerItem["group"], Icon> = {
  TOPUP: "top",
  ENTRY: "entry",
  BID: "bid",
  REFUND: "refund",
  OTHER: "other",
};

function Tile({ icon }: { icon: Icon }) {
  return (
    <span aria-hidden="true" data-tile={icon} className={`${styles.tile} ${styles[icon]}`}>
      <svg
        width={17}
        height={17}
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

/** A single entry's title (F34a plan D4): the approved line for its type, the server's `label` where there is none. */
export function useEntryTitle() {
  const t = useT("transactions");
  return (entry: LedgerItem): string => {
    const product = entry.productName;
    switch (entry.type) {
      // Every demo credit, the sign-up's and the team's later ones alike (the owner, 29 Nov 2026: `money.demo`).
      case "TEST_CREDIT":
        return t("demo");
      case "ENTRY_FEE_DEBIT":
        return product ? t("rowEntry", { product }) : entry.label;
      case "BID_DEBIT":
        return product && entry.bidNumber
          ? t("rowBid", { n: String(entry.bidNumber), product })
          : entry.label;
      // `rowRefund` is approved for a cancelled drop's refunds only (money-copy.md); a dispute refund reads the server's.
      case "ENTRY_FEE_REFUND":
      case "DROP_CANCEL_REFUND":
        return product ? t("rowRefund", { product }) : entry.label;
      default:
        return entry.label;
    }
  };
}

/** "+ETB 100" (a credit), "−ETB 8" (spend) or "ETB 0", from signed santim. */
export function useSignedEtb() {
  const t = useT("transactions");
  const etb = useFormatEtb();
  return (santim: number) =>
    santim > 0
      ? t("credit", { amount: etb(santim) })
      : santim < 0
        ? t("debit", { amount: etb(-santim) })
        : etb(0);
}

/** A marker the sub-line's message carries in place of the reference, so the reference can be drawn unbroken. */
const REF = "\uE000";

/** "11:06 PM · DRP-0M5R0-B01…B04": the message's order, with the reference in one unbreakable piece. */
function SubLine({ time, reference }: { time: string; reference: string }) {
  const t = useT("transactions");
  const [before = "", after = ""] = t("withRef", { time, ref: REF }).split(REF);
  return (
    <>
      {before}
      <span className={styles.ref}>{reference}</span>
      {after}
    </>
  );
}

function Line({
  icon,
  title,
  sub,
  santim,
}: {
  icon: Icon;
  title: string;
  sub: ReactNode;
  santim: number;
}) {
  const signed = useSignedEtb();
  return (
    <>
      <Tile icon={icon} />
      <span className={styles.words}>
        <span data-row-title="" className={styles.title}>
          {title}
        </span>
        <span className={styles.sub}>{sub}</span>
      </span>
      <span className={santim > 0 ? `${styles.amount} ${styles.credit}` : styles.amount}>
        {signed(santim)}
      </span>
    </>
  );
}

const rowClass = (layout: RowLayout, nested = false) =>
  [styles.row, layout === "desk" ? styles.desk : "", nested ? styles.nested : ""]
    .filter(Boolean)
    .join(" ");

function SingleRow({
  entry,
  layout,
  nested = false,
}: {
  entry: LedgerItem;
  layout: RowLayout;
  nested?: boolean;
}) {
  const formatDate = useFormatDate();
  const title = useEntryTitle();
  return (
    <div className={rowClass(layout, nested)}>
      <Line
        icon={ICON_OF[entry.group]}
        title={title(entry)}
        sub={<SubLine time={formatDate(entry.createdAt, "clock")} reference={entry.reference} />}
        santim={entry.amountSantim}
      />
    </div>
  );
}

/** One row of the list: a single entry, or a fold that opens into its entries. */
export function LedgerRowView({ row, layout = "phone" }: { row: LedgerRow; layout?: RowLayout }) {
  const t = useT("transactions");
  const formatDate = useFormatDate();
  const [open, setOpen] = useState(false);
  const id = useId();
  if (row.kind === "single") return <SingleRow entry={row.entry} layout={layout} />;
  const time = formatDate(row.createdAt, "clock");
  const title =
    row.kind === "bids"
      ? t("rowBids", { range: `#${row.from}–${row.to}`, product: row.product })
      : t("rowRefund", { product: row.product });
  const sub =
    row.kind === "bids" ? (
      <SubLine time={time} reference={row.references} />
    ) : (
      t("withRef", { time, ref: t("refundSub", { bids: row.bids }) })
    );
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-rows`}
        onClick={() => setOpen((value) => !value)}
        className={`${rowClass(layout)} focus-ring`}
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
          ? row.entries.map((entry) => (
              <SingleRow key={entry.id} entry={entry} layout={layout} nested />
            ))
          : null}
      </div>
    </>
  );
}
