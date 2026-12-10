"use client";

// H2 Transactions (`/me/transactions`, `?group=`, `?q=`; F34a, restyled to the owner's row-11 board by F105): at phone
// width the balance strip (the ink "+ Top up" only with `flags.topup`, opening Wallet), the search ("Search by
// reference"), the chips scrolling sideways (All · Top-ups with `flags.topup` · Entry fees · Bids · Refunds) and every
// money movement newest first in Addis days, each drop's bids in one minute folded (ledger-groups.ts). The chips and the
// search live in the URL (replaced, never pushed), so Back keeps them and My drops' cancelled card can link `?q=DR-…`;
// the search sends the trimmed text after 400 ms, and only what the contract takes (use-ledger.ts). From 1024 px the
// route draws the desktop Wallet page with this panel's search focused (wallet-layout.tsx, F105 plan D8). Every amount is
// the API's santim (rule 3), and the balance stays masked while "Hide balance" is on. No top-up footer: its 2-minute
// promise waits for F04g (plan D4).
import { walletQuery, type ApiClient, type LedgerGroup } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { BackBar, FilterChips, Skeleton } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { BackLink } from "../../lib/back";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { useBalanceText } from "../wallet/balance-text";
import { DesktopFirstPaint, WalletLayout } from "../wallet/wallet-layout";
import { Days, EmptyLedger, NoResults, SearchBox, ShowMore } from "./ledger-parts";
import styles from "./transactions.module.css";
import { groupOf, useLedger, viewHref } from "./use-ledger";

export { SEARCH_DEBOUNCE_MS } from "./ledger-parts";

export interface TransactionsDeps {
  api?: ApiClient;
  session?: Session;
}

const BASE = "/me/transactions/";

export function TransactionsRoute(deps: TransactionsDeps) {
  return (
    <Suspense
      fallback={
        <>
          <Frame hidden>
            <Loading />
          </Frame>
          <DesktopFirstPaint />
        </>
      }
    >
      <FromUrl {...deps} />
    </Suspense>
  );
}

function FromUrl({ api = appApi, session = appSession }: TransactionsDeps) {
  const params = useSearchParams();
  const group = groupOf(params.get("group"));
  const q = (params.get("q") ?? "").trim();
  return (
    <WalletLayout
      api={api}
      session={session}
      transactions
      phone={(hidden) => (
        <TransactionsScreen group={group} q={q} api={api} session={session} hidden={hidden} />
      )}
    />
  );
}

/** The phone page's frame: back to Wallet, "Transactions"; `hidden` from 1024 px, where the desktop page shows. */
function Frame({ hidden = false, children }: { hidden?: boolean; children: ReactNode }) {
  const t = useT("transactions");
  return (
    <div className={`flex min-h-dvh flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}>
      <BackBar title={t("title")} backTo="/me/wallet/" Link={BackLink} />
      <main className="flex flex-col gap-s-5 px-page-x pt-s-2 pb-s-10">{children}</main>
    </div>
  );
}

function TransactionsScreen({
  group: asked,
  q,
  api,
  session,
  hidden,
}: {
  group: LedgerGroup | null;
  q: string;
  api: ApiClient;
  session: Session;
  hidden: boolean;
}) {
  const t = useT("transactions");
  const router = useRouter();
  const { flags } = useConfig(api);
  const { settled, signedIn } = useSettledSession(session);
  const ledger = useLedger({ api, signedIn, settled, asked, q, topup: flags.topup });
  const { pages, group, days, status } = ledger;

  const chips = [
    { value: "ALL", label: t("chipAll") },
    ...(flags.topup ? [{ value: "TOPUP", label: t("chipTopup") }] : []),
    { value: "ENTRY", label: t("chipEntry") },
    { value: "BID", label: t("chipBid") },
    { value: "REFUND", label: t("chipRefund") },
  ];

  let body: ReactNode;
  if (status === "noResults") body = <NoResults />;
  else if (status === "loading") body = <Loading />;
  else if (status === "failed") {
    const retry = () => void pages.refetch();
    body = ledger.offline ? (
      <States state="offline" onRetry={retry} retryBusy={pages.isFetching} />
    ) : (
      <GenericError onRetry={retry} busy={pages.isFetching} />
    );
  } else if (status === "empty") body = <EmptyLedger topup={flags.topup} />;
  else {
    body = (
      <>
        <Days days={days} layout="phone" />
        <ShowMore pages={pages} />
      </>
    );
  }

  return (
    <Frame hidden={hidden}>
      <BalanceStrip api={api} signedIn={signedIn} topup={flags.topup} />
      <SearchBox base={BASE} group={group} q={q} />
      <FilterChips
        options={chips}
        value={group ?? "ALL"}
        onChange={(value) =>
          router.replace(viewHref(BASE, groupOf(value), q), { scroll: false })
        }
        label={t("filter")}
        className="-mx-page-x px-page-x"
      />
      {body}
    </Frame>
  );
}

/** The board's strip: the wallet, "Balance" and the amount (masked by Hide balance), "+ Top up" only in phase 2. */
function BalanceStrip({
  api,
  signedIn,
  topup,
}: {
  api: ApiClient;
  signedIn: boolean;
  topup: boolean;
}) {
  const t = useT("transactions");
  const balanceText = useBalanceText();
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  return (
    <section className={styles.strip}>
      <span className={styles.walletIcon}>
        <WalletIcon />
      </span>
      <span className={styles.figure}>
        <span className={styles.label}>{t("balance")}</span>
        <b className={styles.amount}>
          {wallet.data ? balanceText(wallet.data.balanceSantim) : "—"}
        </b>
      </span>
      {topup ? (
        <ShellLink href="/me/wallet/" className={`${styles.topup} focus-ring`}>
          <span className={styles.topupPill}>
            <PlusIcon />
            {t("topup")}
          </span>
        </ShellLink>
      ) : null}
    </section>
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

/** The board's wallet, before H2's balance. */
function WalletIcon() {
  return (
    <svg
      aria-hidden="true"
      width={20}
      height={20}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 7a2 2 0 0 1 2-2h13v4" />
      <path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z" />
      <circle cx="16" cy="14.5" r="1.2" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      aria-hidden="true"
      width={15}
      height={15}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}
