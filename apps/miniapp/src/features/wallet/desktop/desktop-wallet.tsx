"use client";

// Wallet on desktop (F105; the owner's board "Desktop · Wallet", 1440 px; from 1024 px), in the shell's desktop chrome
// (the top bar above, the footer under it), for both `/me/wallet` and `/me/transactions` (plan D8):
// - "Wallet" (40/48);
// - the left column: the dark balance card (the API's santim, formatted once: rule 3; the eye, kept on the device; phase
//   1's "Demo money" label, its note and the demo-low line). No top-up card and no example line while `flags.topup` is
//   off (F04g builds them); no limit line (plan D3); no History button (the history is beside it);
// - the right column: the Transactions panel: its title with the search beside it (focused once when the route is
//   `/me/transactions`), the chips (Top-ups only with `flags.topup`), the Addis day groups with full names, Show more,
//   and the footer note "Cancelled drops are refunded here, every birr." (the top-up line waits for F04g: plan D4).
// The chip and the search live in the URL of the route it's on (replaced, never pushed); one ledger read per view
// (use-ledger.ts). States (plan D12): loading (the skeleton's shapes in place), the wallet read failing (the app's
// offline or error state under the title), the history failing (the state inside the panel), empty, no results,
// signed out (the title alone: no balance the server didn't send).
import { toProblem, walletQuery, type ApiClient, type LedgerGroup } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { FilterChips } from "@drop/ui/kit";
import { useQuery } from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { GenericError } from "../../../components/generic-error";
import { useConfig } from "../../../config/use-config";
import type { Session } from "../../../lib/session";
import { useSettledSession } from "../../../lib/use-settled-session";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { useDevicePrefs } from "../../../state/device-prefs";
import {
  Days,
  EmptyLedger,
  NoResults,
  SearchBox,
  ShowMore,
} from "../../transactions/ledger-parts";
import { groupOf, useLedger, viewHref } from "../../transactions/use-ledger";
import { useBalanceText } from "../balance-text";
import { useDemoLow } from "../use-demo-low";
import { EyeIcon } from "../wallet-icons";
import styles from "./desktop.module.css";
import { RowShapes, WALLET_BOX, WalletColumnsSkeleton } from "./wallet-skeleton";

export function DesktopWallet({
  api,
  session,
  focusSearch,
}: {
  api: ApiClient;
  session: Session;
  /** The route is `/me/transactions`: the search takes the focus once. */
  focusSearch: boolean;
}) {
  const t = useT("wallet");
  const { signedIn, settled } = useSettledSession(session);
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  const { money } = useConfig(api);
  const low = useDemoLow({ api, session, balanceSantim: wallet.data?.balanceSantim });

  let content: ReactNode;
  if (!settled || (signedIn && wallet.isPending)) content = <WalletColumnsSkeleton />;
  else if (wallet.isError && !wallet.data) {
    const retry = () => void wallet.refetch();
    content = (
      <div className={styles.state}>
        {toProblem(wallet.error).code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={wallet.isFetching} />
        ) : (
          <GenericError onRetry={retry} busy={wallet.isFetching} />
        )}
      </div>
    );
  } else if (!wallet.data) content = null;
  else {
    content = (
      <div className={WALLET_BOX.columns}>
        <div className={WALLET_BOX.aside}>
          <BalanceCard balanceSantim={wallet.data.balanceSantim} demo={money.demo} low={low} />
        </div>
        <Panel api={api} session={session} focusSearch={focusSearch} />
      </div>
    );
  }
  return (
    <div data-desktop-wallet="" className={WALLET_BOX.page}>
      <div className={WRAP}>
        <h1 className={WALLET_BOX.title}>{t("title")}</h1>
        {content}
      </div>
    </div>
  );
}

/** The dark card: "Balance" (and "Demo money"), the eye, the amount (masked while hidden), the demo lines. */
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
  const hidden = useDevicePrefs((state) => state.hideBalance);
  const setHidden = useDevicePrefs((state) => state.setHideBalance);
  return (
    <section className={styles.balance}>
      <div className={styles.balanceTop}>
        <span className={styles.label}>
          {t("balance")}
          {demo ? <span className={styles.demo}>{t("demo")}</span> : null}
        </span>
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
      <b className={styles.amount}>{balanceText(balanceSantim)}</b>
      {demo ? <p className={styles.note}>{t("demoNote")}</p> : null}
      {low ? <p className={`${styles.note} ${styles.low}`}>{t("demoLow")}</p> : null}
    </section>
  );
}

/** The chip and the search from the URL of the route the page is on (`/me/wallet/` or `/me/transactions/`). */
function useView(): { base: string; asked: LedgerGroup | null; q: string } {
  const params = useSearchParams();
  const pathname = usePathname();
  const base = pathname.endsWith("/") ? pathname : `${pathname}/`;
  return { base, asked: groupOf(params.get("group")), q: (params.get("q") ?? "").trim() };
}

/** The Transactions panel: its own component, so the panel's reads and keys never re-render the balance card. */
function Panel({
  api,
  session,
  focusSearch,
}: {
  api: ApiClient;
  session: Session;
  focusSearch: boolean;
}) {
  const t = useT("transactions");
  const router = useRouter();
  const { flags } = useConfig(api);
  const { settled, signedIn } = useSettledSession(session);
  const { base, asked, q } = useView();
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
  if (status === "noResults") body = <NoResults layout="desk" />;
  else if (status === "loading") body = <RowShapes />;
  else if (status === "failed") {
    const retry = () => void pages.refetch();
    body = (
      <div className={styles.state}>
        {ledger.offline ? (
          <States state="offline" onRetry={retry} retryBusy={pages.isFetching} />
        ) : (
          <GenericError onRetry={retry} busy={pages.isFetching} />
        )}
      </div>
    );
  } else if (status === "empty") body = <EmptyLedger topup={flags.topup} layout="desk" />;
  else {
    body = (
      <>
        <Days days={days} layout="desk" />
        <ShowMore pages={pages} />
      </>
    );
  }

  return (
    <section data-wallet-panel="" className={WALLET_BOX.panel}>
      <div className={WALLET_BOX.panelHead}>
        <h2 className={styles.panelTitle}>{t("title")}</h2>
        <div className={styles.search}>
          <SearchBox base={base} group={group} q={q} autoFocus={focusSearch} />
        </div>
      </div>
      <div className={styles.chips}>
        <FilterChips
          options={chips}
          value={group ?? "ALL"}
          onChange={(value) =>
            router.replace(viewHref(base, groupOf(value), q), { scroll: false })
          }
          label={t("filter")}
        />
      </div>
      {body}
      <p className={styles.foot}>{t("refundNote")}</p>
    </section>
  );
}
