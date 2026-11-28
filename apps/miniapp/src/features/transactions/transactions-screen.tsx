"use client";

// H2 Transactions (`/me/transactions`, `?group=`, `?q=`; the boards V2Transactions and V2TransactionsEmpty; F34a): every
// money movement newest first (`GET /wallet/ledger`, 50 a page), in Addis days, with each drop's runs folded
// (ledger-groups.ts). The chips and the search live in the URL (`router.replace`), so Back keeps them; the search sends
// the trimmed text after 400 ms, and only text the contract takes (letters, digits, `-`): anything else, or a 422, reads
// "no results" (plan D5). Top-ups and their footer stay hidden while `flags.topup` is off (phase 1). Every amount is the
// API's santim (rule 3).
import {
  LEDGER_Q,
  ledgerPagesQuery,
  toProblem,
  walletQuery,
  type ApiClient,
  type LedgerGroup,
} from "@drop/api";
import { toEthiopian } from "@drop/core-ts";
import { useFormatDate, useFormatEtb, useLocale, useT } from "@drop/i18n";
import { States, useNow } from "@drop/ui";
import { BackBar, Button, EmptyState, FilterChips, SearchField, Skeleton } from "@drop/ui/kit";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { LedgerRowView } from "./components/ledger-row";
import { addisDayKey, groupLedger, type LedgerDay } from "./ledger-groups";

export interface TransactionsDeps {
  api?: ApiClient;
  session?: Session;
}

/** The search waits this long after the last key before it reaches the URL and the request. */
export const SEARCH_DEBOUNCE_MS = 400;
const GROUPS: readonly LedgerGroup[] = ["TOPUP", "ENTRY", "BID", "REFUND"];
const groupOf = (value: string | null): LedgerGroup | null =>
  GROUPS.includes(value as LedgerGroup) ? (value as LedgerGroup) : null;

/** The URL for a view: the chip and the search, each only when set. */
function hrefOf(group: LedgerGroup | null, q: string) {
  const params = new URLSearchParams();
  if (group) params.set("group", group);
  if (q) params.set("q", q);
  const query = params.toString();
  return query ? `/me/transactions/?${query}` : "/me/transactions/";
}

export function TransactionsRoute(deps: TransactionsDeps) {
  return (
    <Suspense fallback={<Frame>{<Loading />}</Frame>}>
      <FromUrl {...deps} />
    </Suspense>
  );
}

function FromUrl({ api = appApi, session = appSession }: TransactionsDeps) {
  const params = useSearchParams();
  return (
    <TransactionsScreen
      group={groupOf(params.get("group"))}
      q={(params.get("q") ?? "").trim()}
      api={api}
      session={session}
    />
  );
}

function Frame({ children }: { children: ReactNode }) {
  const t = useT("transactions");
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <BackBar title={t("title")} backTo="/me/wallet/" Link={ShellLink} />
      <main className="flex flex-col gap-s-5 px-page-x pt-s-2 pb-s-10">{children}</main>
    </div>
  );
}

function TransactionsScreen({
  group,
  q,
  api,
  session,
}: {
  group: LedgerGroup | null;
  q: string;
  api: ApiClient;
  session: Session;
}) {
  const t = useT("transactions");
  const common = useT("common");
  const etb = useFormatEtb();
  const router = useRouter();
  const { flags } = useConfig(api);
  const { settled, signedIn } = useSettledSession(session);
  // The field as typed; the URL (and the request) follow it 400 ms after the last key.
  const [typed, setTyped] = useState(q);
  useEffect(() => {
    const trimmed = typed.trim();
    if (trimmed === q) return;
    const timer = setTimeout(
      () => router.replace(hrefOf(group, trimmed), { scroll: false }),
      SEARCH_DEBOUNCE_MS,
    );
    return () => clearTimeout(timer);
  }, [typed, q, group, router]);
  // Text the contract can't take is never sent: it can only find nothing (plan D5).
  const sendable = q === "" || LEDGER_Q.test(q);
  const pages = useInfiniteQuery({
    ...ledgerPagesQuery(api, { group, q: q || null }),
    enabled: signedIn && sendable,
  });
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });

  const chips = [
    { value: "ALL", label: t("chipAll") },
    ...(flags.topup ? [{ value: "TOPUP", label: t("chipTopup") }] : []),
    { value: "ENTRY", label: t("chipEntry") },
    { value: "BID", label: t("chipBid") },
    { value: "REFUND", label: t("chipRefund") },
  ];
  const filtered = group !== null || q !== "";
  const items = pages.data?.pages.flatMap((page) => page.items) ?? [];

  let body: ReactNode;
  if (!sendable || (pages.isError && toProblem(pages.error).code === "VALIDATION")) {
    body = <NoResults />;
  } else if (!settled || (signedIn && pages.isPending)) {
    body = <Loading />;
  } else if (pages.isError && pages.data === undefined) {
    const retry = () => void pages.refetch();
    body =
      toProblem(pages.error).code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={pages.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={pages.isFetching} />
      );
  } else if (items.length === 0) {
    body = filtered ? (
      <NoResults />
    ) : (
      <div className="rounded-v2-card bg-white">
        <EmptyState icon={<ReceiptIcon />} title={t("emptyTitle")} body={t("emptyBody")} />
      </div>
    );
  } else {
    body = (
      <>
        <Days days={groupLedger(items)} />
        {pages.hasNextPage ? (
          <div className="flex flex-col gap-s-3">
            {pages.isFetchNextPageError && !pages.isFetchingNextPage ? (
              <p role="alert" className="text-center text-caption font-semibold text-red-text">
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
        ) : null}
      </>
    );
  }

  return (
    <Frame>
      <section className="flex items-center gap-s-5 rounded-v2-card bg-white p-s-6">
        <span className="min-w-0 flex-1">
          <span className="block text-caption text-text-3">{t("balance")}</span>
          <b className="text-h3 text-text tabular-nums">
            {wallet.data ? etb(wallet.data.balanceSantim) : "—"}
          </b>
        </span>
      </section>
      <SearchField
        value={typed}
        onChange={setTyped}
        placeholder={t("search")}
        label={t("search")}
      />
      <FilterChips
        options={chips}
        value={group ?? "ALL"}
        onChange={(value) => router.replace(hrefOf(groupOf(value), q), { scroll: false })}
        label={t("filter")}
        className="-mx-page-x px-page-x"
      />
      {body}
    </Frame>
  );
}

/** The days, newest first: "Today", "Yesterday", then the weekday and date in Addis time (plan D7). */
function Days({ days }: { days: LedgerDay[] }) {
  const heading = useDayHeading();
  return (
    <div className="flex flex-col gap-s-5">
      {days.map((day) => (
        <section key={day.key} aria-label={heading(day.key)}>
          <h2 className="mx-s-1 mb-s-3 text-caption font-bold text-text-3">{heading(day.key)}</h2>
          <ul className="overflow-hidden rounded-v2-card bg-white inset-shadow-ring-1">
            {day.rows.map((row, index) => (
              <li
                key={row.kind === "single" ? row.entry.id : row.entries[0]!.id}
                className={index ? "border-t border-line-soft" : undefined}
              >
                <LedgerRowView row={row} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * A day's heading from its Addis key: Today and Yesterday by the shared ticker's now, else "Mon, 23 Nov" in en and the
 * weekday with the Ethiopian month and day in am (the board's "ሰኞ፣ ኅዳር 14").
 */
export function useDayHeading() {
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

function NoResults() {
  const t = useT("transactions");
  return (
    <div className="rounded-v2-card bg-white">
      <EmptyState title={t("noResults")} />
    </div>
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-s-3">
      <Skeleton variant="row" />
      <Skeleton variant="row" />
      <Skeleton variant="row" />
    </div>
  );
}

function ReceiptIcon() {
  return (
    <svg
      aria-hidden="true"
      width={28}
      height={28}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" />
      <path d="M9 8h6M9 12h6" />
    </svg>
  );
}
