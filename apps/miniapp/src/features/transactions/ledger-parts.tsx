"use client";

// The history's list parts (F105), shared by the phone's Transactions page and the desktop Wallet page's panel: the
// search box (the URL follows it 400 ms after the last key), the Addis day groups ("Today", "Yesterday", then "Mon, 7 Dec"
// / "ሰኞ፣ ኅዳር 28"), the empty and no-results cards (My drops' empty pattern with the approved lines: plan D10), and Show
// more by the cursor. Every row is `LedgerRowView` (the API's santim, formatted once: rule 3).
import type { LedgerGroup } from "@drop/api";
import { toEthiopian } from "@drop/core-ts";
import { useFormatDate, useLocale, useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { Button, SearchField } from "@drop/ui/kit";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LedgerRowView, type RowLayout } from "./components/ledger-row";
import { ReceiptIcon } from "./components/receipt-icon";
import { addisDayKey, type LedgerDay, type LedgerRow } from "./ledger-groups";
import styles from "./ledger-parts.module.css";
import { viewHref, type useLedger } from "./use-ledger";

/** The search waits this long after the last key before it reaches the URL and the request. */
const SEARCH_DEBOUNCE_MS = 400;

/** The chips, phone and desktop alike: Top-ups only with `flags.topup` (phase 1 has none: `useLedger` reads it as All). */
export function useLedgerChips(topup: boolean) {
  const t = useT("transactions");
  return [
    { value: "ALL", label: t("chipAll") },
    ...(topup ? [{ value: "TOPUP", label: t("chipTopup") }] : []),
    { value: "ENTRY", label: t("chipEntry") },
    { value: "BID", label: t("chipBid") },
    { value: "REFUND", label: t("chipRefund") },
  ];
}

/**
 * The search field as typed; the URL (and the request) follow it 400 ms after the last key, trimmed, on `base` (the
 * route it's on). Its own component, so a key re-renders the field, not the list (F34a review Q4). `autoFocus`: the
 * desktop page opened as `/me/transactions` (F105 plan D8), once.
 */
export function SearchBox({
  base,
  group,
  q,
  autoFocus = false,
}: {
  base: string;
  group: LedgerGroup | null;
  q: string;
  autoFocus?: boolean;
}) {
  const t = useT("transactions");
  const router = useRouter();
  const [typed, setTyped] = useState(q);
  // The page keeps this field across a change of the query alone (Next keys a page without its search params): a new
  // `q` from outside (a link to the same route, such as the top bar's balance; Back) replaces what was typed, or the
  // debounce below would send the old text back. The field's own text arriving (`sent`) leaves it alone, keys typed
  // since included (F105 review Q1).
  const [seen, setSeen] = useState(q);
  const [sent, setSent] = useState<string | null>(null);
  if (q !== seen) {
    setSeen(q);
    if (q !== sent && q !== typed.trim()) setTyped(q);
  }
  const box = useRef<HTMLDivElement>(null);
  // Once, when the page opens: a later render never takes the focus back.
  const focusOnOpen = useRef(autoFocus);
  useEffect(() => {
    if (focusOnOpen.current) box.current?.querySelector("input")?.focus();
  }, []);
  useEffect(() => {
    const trimmed = typed.trim();
    if (trimmed === q) return;
    const timer = setTimeout(() => {
      setSent(trimmed);
      router.replace(viewHref(base, group, trimmed), { scroll: false });
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [typed, q, group, base, router]);
  return (
    <div ref={box} data-ledger-search="">
      <SearchField
        value={typed}
        onChange={setTyped}
        placeholder={t("search")}
        label={t("search")}
      />
    </div>
  );
}

const keyOf = (row: LedgerRow) => (row.kind === "single" ? row.entry.id : row.entries[0]!.id);

/** The days, newest first, each under its heading: a white card a day on the phone, hairlines in the desktop panel. */
export function Days({ days, layout }: { days: LedgerDay[]; layout: RowLayout }) {
  const desk = layout === "desk";
  return (
    <div className={desk ? styles.deskDays : styles.days}>
      {days.map((day) => (
        <section key={day.key}>
          <DayHeading dayKey={day.key} />
          <ul className={desk ? styles.deskList : styles.card}>
            {day.rows.map((row) => (
              <li key={keyOf(row)}>
                <LedgerRowView row={row} layout={layout} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** One day's heading: the minute ticker re-renders the heading, not the day's rows (F34a review Q4). */
function DayHeading({ dayKey }: { dayKey: string }) {
  const heading = useDayHeading();
  return <h2 className={styles.heading}>{heading(dayKey)}</h2>;
}

/**
 * A day's heading from its Addis key: Today and Yesterday by the shared ticker's now, else "Mon, 23 Nov" in en and the
 * weekday with the Ethiopian month and day in am (the board's "ሰኞ፣ ኅዳር 28").
 */
function useDayHeading() {
  const t = useT("transactions");
  const common = useT("common");
  const formatDate = useFormatDate();
  const locale = useLocale();
  const now = useNow(60_000);
  return (key: string) => {
    if (now !== null) {
      const today = addisDayKey(new Date(now).toISOString());
      const yesterday = addisDayKey(new Date(now - 86_400_000).toISOString());
      if (key === today) return common("dateToday");
      if (key === yesterday) return common("dateYesterday");
    }
    const [year, month, day] = key.split("-").map(Number) as [number, number, number];
    // Noon in Addis: the same calendar day whatever the formatter's zone.
    const noon = `${key}T09:00:00.000Z`;
    const weekday = formatDate(noon, "weekday");
    if (locale === "am") {
      const eth = toEthiopian({ year, month, day });
      return t("dayHeading", {
        weekday,
        month: common(`ethMonth.${eth.month}` as "ethMonth.1"),
        day: String(eth.day),
      });
    }
    return t("dayHeading", { weekday, day: String(day), month: formatDate(noon, "month") });
  };
}

const emptyClass = (layout: RowLayout) =>
  layout === "desk" ? `${styles.empty} ${styles.flat}` : styles.empty;

/** Nothing matches the search or the chip. */
export function NoResults({ layout = "phone" }: { layout?: RowLayout }) {
  const t = useT("transactions");
  return (
    <div className={`${emptyClass(layout)} ${styles.noResults}`}>
      <h2 className={styles.emptyTitle}>{t("noResults")}</h2>
    </div>
  );
}

/** No history yet (phase 1's line leaves out top-ups: the owner, 29 Nov 2026). */
export function EmptyLedger({ topup, layout = "phone" }: { topup: boolean; layout?: RowLayout }) {
  const t = useT("transactions");
  return (
    <div className={emptyClass(layout)}>
      <span aria-hidden="true" className={styles.circle}>
        <ReceiptIcon />
      </span>
      <h2 className={styles.emptyTitle}>{t("emptyTitle")}</h2>
      <p className={styles.emptyBody}>{t(topup ? "emptyBody" : "emptyBodyDemo")}</p>
    </div>
  );
}

/** "Show more" while there's a next page; a failed next page keeps the rows and says so above the button. */
export function ShowMore({ pages }: { pages: ReturnType<typeof useLedger>["pages"] }) {
  const t = useT("transactions");
  const common = useT("common");
  if (!pages.hasNextPage) return null;
  return (
    <div className={styles.more}>
      {pages.isFetchNextPageError && !pages.isFetchingNextPage ? (
        <p role="alert" className={styles.moreError}>
          {common("errorTitle")}
        </p>
      ) : null}
      <Button
        variant="quiet"
        onClick={() => void pages.fetchNextPage()}
        loading={pages.isFetchingNextPage}
      >
        {t("more")}
      </Button>
    </div>
  );
}
