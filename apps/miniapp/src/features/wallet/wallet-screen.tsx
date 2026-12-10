"use client";

// H1 Wallet (`/me/wallet`; F34a, restyled to the owner's row-11 board by F105). At phone width, phase 1's page: the
// balance card ("Balance" and the amount from `GET /wallet`, formatted once: rule 3; "Demo money" and its note while
// `/config` says the money is demo; the eye toggle that hides it, kept on the device by F24's store; History, opening
// Transactions) and Recent (the 3 newest rows of the history, folded as on H2, and See all), or the empty card when the
// history has none. In phase 1 a balance that can't cover the cheapest open drop reads `money.demoLow` (Me's rule,
// use-demo-low.ts). No top-up card while `flags.topup` is off, and none built yet (F04g); no limit line (plan D3); no
// own-number row (the board has none outside the top-up card: plan D2). A waiting top-up is never added to the balance.
// No balance is drawn until the server sends one: signed out, there is none to show (F34a review M1). From 1024 px the
// desktop Wallet page (wallet-layout.tsx).
import { ledgerPagesQuery, toProblem, walletQuery, type ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { BackBar, Skeleton } from "@drop/ui/kit";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import { BackLink } from "../../lib/back";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { useDevicePrefs } from "../../state/device-prefs";
import { LedgerRowView } from "../transactions/components/ledger-row";
import { groupLedger } from "../transactions/ledger-groups";
import { EmptyLedger } from "../transactions/ledger-parts";
import { useBalanceText } from "./balance-text";
import { useDemoLow } from "./use-demo-low";
import { EyeIcon, ListIcon } from "./wallet-icons";
import { WalletLayout } from "./wallet-layout";
import styles from "./wallet.module.css";

export interface WalletDeps {
  api?: ApiClient;
  session?: Session;
}

/** How many of the newest rows H1's Recent shows. */
export const RECENT_ROWS = 3;

export function WalletScreen({ api = appApi, session = appSession }: WalletDeps) {
  return (
    <WalletLayout
      api={api}
      session={session}
      phone={(hidden) => <WalletPhone api={api} session={session} hidden={hidden} />}
    />
  );
}

function WalletPhone({
  api,
  session,
  hidden,
}: {
  api: ApiClient;
  session: Session;
  hidden: boolean;
}) {
  const t = useT("wallet");
  const { signedIn, settled } = useSettledSession(session);
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  const ledger = useInfiniteQuery({ ...ledgerPagesQuery(api), enabled: signedIn });
  const { money, flags } = useConfig(api);
  const low = useDemoLow({ api, session, balanceSantim: wallet.data?.balanceSantim });

  let body: ReactNode;
  if (!settled || (signedIn && wallet.isPending)) body = <Loading />;
  else if (wallet.isError && !wallet.data) {
    const retry = () => void wallet.refetch();
    body =
      toProblem(wallet.error).code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={wallet.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={wallet.isFetching} />
      );
  } else {
    const rows = groupLedger(ledger.data?.pages[0]?.items ?? [])
      .flatMap((day) => day.rows)
      .slice(0, RECENT_ROWS);
    body = (
      <>
        {wallet.data ? (
          <BalanceCard balanceSantim={wallet.data.balanceSantim} demo={money.demo} low={low} />
        ) : null}
        {/* Recent once the history has answered: its rows, or the empty card (nothing while it loads or failed). */}
        {ledger.isSuccess ? (
          <section className="flex flex-col gap-s-3">
            <div className={styles.recentHead}>
              <h2 className={styles.recentTitle}>{t("recent")}</h2>
              {rows.length > 0 ? (
                <ShellLink href="/me/transactions/" className={`${styles.seeAll} focus-ring`}>
                  {t("seeAll")} ›
                </ShellLink>
              ) : null}
            </div>
            {rows.length > 0 ? (
              <ul className={styles.rows}>
                {rows.map((row) => (
                  <li key={row.kind === "single" ? row.entry.id : row.entries[0]!.id}>
                    <LedgerRowView row={row} />
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyLedger topup={flags.topup} />
            )}
          </section>
        ) : null}
      </>
    );
  }
  return (
    <div className={`flex min-h-dvh flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}>
      <BackBar title={t("title")} backTo="/me/" Link={BackLink} />
      <main className="flex flex-col gap-s-5 px-page-x pt-s-2 pb-s-10">{body}</main>
    </div>
  );
}

/**
 * The balance (the API's santim, formatted once) with its label, the demo label and note, the eye toggle and History.
 * Hidden, it reads "ETB •••" (the WalletChip's mask: the formatter's own output with its digits masked).
 */
function BalanceCard({
  balanceSantim,
  demo,
  low,
}: {
  balanceSantim: number;
  demo: boolean;
  low: boolean;
}) {
  const t = useT("wallet");
  const balanceText = useBalanceText();
  // The shell hydrates the store from storage (AppShell, every route).
  const hidden = useDevicePrefs((state) => state.hideBalance);
  const setHidden = useDevicePrefs((state) => state.setHideBalance);
  return (
    <section className={styles.card}>
      <div className={styles.top}>
        <div className={styles.figure}>
          <span className={styles.label}>
            {t("balance")}
            {demo ? <span className={styles.demo}>{t("demo")}</span> : null}
          </span>
          <div className={styles.amountRow}>
            <span className={styles.amount}>{balanceText(balanceSantim)}</span>
            <button
              type="button"
              aria-label={t("hide")}
              aria-pressed={hidden}
              onClick={() => setHidden(!hidden)}
              className={`${styles.eye} focus-ring`}
            >
              <EyeIcon off={hidden} />
            </button>
          </div>
        </div>
        <ShellLink href="/me/transactions/" className={`${styles.history} focus-ring`}>
          <span className={styles.historyPill}>
            <ListIcon />
            {t("history")}
          </span>
        </ShellLink>
      </div>
      {demo ? <p className={styles.note}>{t("demoNote")}</p> : null}
      {low ? <p className={`${styles.note} ${styles.low}`}>{t("demoLow")}</p> : null}
    </section>
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="flex flex-col gap-s-5">
      <Skeleton variant="card" />
      <Skeleton variant="row" />
      <Skeleton variant="row" />
    </div>
  );
}
