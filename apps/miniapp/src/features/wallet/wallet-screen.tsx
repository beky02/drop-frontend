"use client";

// H1 Wallet (`/me/wallet`; V2Wallet, phase 1's demo variant; F34a): the balance (`GET /wallet`, formatted once, rule 3),
// "Demo money" while `/config` says the money is demo, an eye toggle that hides it (F24's device-prefs store, kept
// across a reload), History, the own masked number with "Verified by SMS" when `Me.verification` says SMS (as Me's
// card), and the last 3 rows of the history (folded as on H2). No balance is drawn until the server sends one: signed
// out, there is none to show (review M1). In phase 1 a balance that can't cover the cheapest open drop reads
// `money.demoLow`, on Me's own rule (`isDemoLow`, the owner, 29 Nov 2026). This screen draws no top-up controls and no
// limit note in any phase: `flags.topup` only feeds that rule (F52 review M1; F55). A waiting top-up is never added to
// the balance, and has no line in phase 1 (plan D10).
import {
  dropsQuery,
  ledgerPagesQuery,
  meQuery,
  toProblem,
  walletQuery,
  type ApiClient,
} from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { BackBar, Skeleton } from "@drop/ui/kit";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { ShellLink } from "../../shell/shell-link";
import { useDevicePrefs } from "../../state/device-prefs";
import { cheapestOpenFeeSantim } from "../drops/cheapest-fee";
import { useJoined, withJoined } from "../drops/use-joined";
import { merged } from "../drops/drops-filter";
import { isDemoLow } from "../me/smart-button";
import { LedgerRowView } from "../transactions/components/ledger-row";
import { ReceiptIcon } from "../transactions/components/receipt-icon";
import { groupLedger } from "../transactions/ledger-groups";
import { useBalanceText } from "./balance-text";
import { BackLink } from "../../lib/back";

export interface WalletDeps {
  api?: ApiClient;
  session?: Session;
}

/** How many of the newest rows H1's Recent shows. */
export const RECENT_ROWS = 3;

export function WalletScreen({ api = appApi, session = appSession }: WalletDeps) {
  const t = useT("wallet");
  const { signedIn, settled } = useSettledSession(session);
  const wallet = useQuery({ ...walletQuery(api), enabled: signedIn });
  const me = useQuery({ ...meQuery(api), enabled: signedIn });
  const ledger = useInfiniteQuery({ ...ledgerPagesQuery(api), enabled: signedIn });
  // The open drops, as Me reads them, for the cheapest entry: known only when both lists have loaded (Me's review M3),
  // and "joined" from the user's own active drops (the lists are token-less, F64).
  const joined = useJoined({ api, session });
  const live = useQuery({ ...dropsQuery(api, "live"), enabled: settled });
  const upcoming = useQuery({ ...dropsQuery(api, "upcoming"), enabled: settled });
  const { money, flags } = useConfig(api);
  const low = isDemoLow({
    balanceSantim: wallet.data?.balanceSantim,
    cheapestFeeSantim:
      live.isSuccess && upcoming.isSuccess && joined.ids !== null
        ? cheapestOpenFeeSantim(
            withJoined({ items: merged(live.data.items, upcoming.data.items) }, joined.ids).items,
          )
        : undefined,
    topup: flags.topup,
    demo: money.demo,
  });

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
    // The own number's mask (0.13.26), never the one others may see (rule 9).
    const mask = me.data?.phoneMaskedOwn ?? null;
    // Only what the server says proved the account (Me's card, F30 review S3): no line without it.
    const bySms = me.data?.verification === "SMS";
    const rows = groupLedger(ledger.data?.pages[0]?.items ?? [])
      .flatMap((day) => day.rows)
      .slice(0, RECENT_ROWS);
    body = (
      <>
        {wallet.data ? (
          <BalanceCard balanceSantim={wallet.data.balanceSantim} demo={money.demo} low={low} />
        ) : null}
        {mask ? (
          <section className="flex min-h-12 items-center gap-s-5 rounded-v2-card bg-white px-s-6 py-s-4">
            <span className="min-w-0 flex-1 text-body-s font-bold text-text tabular-nums">
              {mask.replaceAll(" ", " ")}
            </span>
            {bySms ? (
              <span className="inline-flex shrink-0 items-center gap-s-1 text-caption font-bold text-green-text">
                <TickIcon />
                {t("verification")}
              </span>
            ) : null}
          </section>
        ) : null}
        {rows.length > 0 ? (
          <section>
            <div className="mx-s-1 mb-s-3 flex items-center justify-between">
              <h2 className="text-caption font-bold text-text-3">{t("recent")}</h2>
              <ShellLink
                href="/me/transactions/"
                className="flex min-h-12 items-center text-caption font-bold text-link focus-ring"
              >
                {t("seeAll")} ›
              </ShellLink>
            </div>
            <ul className="overflow-hidden rounded-v2-card bg-white inset-shadow-ring-1">
              {rows.map((row, index) => (
                <li
                  key={row.kind === "single" ? row.entry.id : row.entries[0]!.id}
                  className={index ? "border-t border-line-soft" : undefined}
                >
                  <LedgerRowView row={row} />
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </>
    );
  }
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <BackBar title={t("title")} backTo="/me/" Link={BackLink} />
      <main className="flex flex-col gap-s-5 px-page-x pt-s-2 pb-s-10">{body}</main>
    </div>
  );
}

/**
 * The balance (the API's santim, formatted once) with its label, the demo line, the eye toggle and History. Hidden, it
 * reads "ETB •••" (the WalletChip's mask: the formatter's own output with its digits masked).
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
  const amount = balanceText(balanceSantim);
  return (
    <section className="flex flex-col gap-s-3 rounded-v2-card bg-white p-s-6">
      <div className="flex items-center gap-s-5">
        <div className="min-w-0 flex-1">
          <p className="text-caption text-text-3">
            {t("balance")}
            {demo ? <span className="ml-s-2 font-bold text-amber-text">{t("demo")}</span> : null}
          </p>
          <div className="flex items-center gap-s-2">
            <span className="text-h1 text-text tabular-nums">{amount}</span>
            <button
              type="button"
              aria-label={t("hide")}
              aria-pressed={hidden}
              onClick={() => setHidden(!hidden)}
              className="flex size-tap-min shrink-0 items-center justify-center rounded-pill text-text-3 focus-ring"
            >
              <EyeIcon off={hidden} />
            </button>
          </div>
        </div>
        <ShellLink
          href="/me/transactions/"
          className="flex min-h-tap-min shrink-0 items-center rounded-pill focus-ring"
        >
          <span className="flex min-h-10 items-center gap-s-2 rounded-pill bg-paper px-s-6 text-body-s font-bold text-text inset-shadow-ring-1">
            <ReceiptIcon size={16} />
            {t("history")}
          </span>
        </ShellLink>
      </div>
      {demo ? <p className="text-caption text-text-3">{t("demoNote")}</p> : null}
      {low ? <p className="text-caption font-bold text-amber-text">{t("demoLow")}</p> : null}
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

function EyeIcon({ off }: { off: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {off ? <path d="M3 3l18 18" /> : null}
    </svg>
  );
}

function TickIcon() {
  return (
    <svg
      aria-hidden="true"
      width={12}
      height={12}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12l5 5 9-10" />
    </svg>
  );
}
