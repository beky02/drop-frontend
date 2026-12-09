"use client";

// Winners on desktop (F100; the owner's boards "Desktop · Winners" and "Desktop · Winners · guest", 1440 px; from
// 1024 px), in the shell's desktop chrome (the top bar above, Winners current; the footer under it):
// - the header: "Winners" (40/48) and the board's line; its right-hand slot stays empty until request 028's stats are
//   synced (F100b: the 3 number cards, from 10 winners). No category chips until 028's `filters` (F100b). No client totals;
// - the winner cards three across, one per `GET /winners` item, newest first (desk-winner-card.tsx);
// - "Show more winners": the next page by `nextCursor` (pages of 20), gone on the last;
// - the dark "Check any win" band → F99's desktop Fairness.
// One read, the phone's: `winnersPagesQuery(api, "")` (the same key and 10 min lifetime, plan D2). States (plan D6):
// loading (the header and 6 card skeletons, as the first paint), no winners (the phone's line and All drops), the error
// and offline G-states, the offline banner over a loaded list.
import { toProblem, winnersPagesQuery, type ApiClient } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { Banner, Button, EmptyState, TrophyIcon } from "@drop/ui/kit";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useId } from "react";
import { GenericError } from "../../../components/generic-error";
import { useOnline } from "../../../lib/use-online";
import { SlowNote, WRAP } from "../../../shell/desktop/skeleton-parts";
import { ShellLink } from "../../../shell/shell-link";
import { DeskWinnerCard } from "./desk-winner-card";
import styles from "./desktop.module.css";
import { CardsSkeleton, WINNERS_GRID, WINNERS_PAGE, WinnersHead } from "./winners-skeleton";

/** The phone's read (plan D2): no search, the same key and lifetime, so both layouts share the cache. */
function useWinnersPages(api: ApiClient) {
  return useInfiniteQuery(winnersPagesQuery(api, ""));
}
type List = ReturnType<typeof useWinnersPages>;

export function DesktopWinners({ api }: { api: ApiClient }) {
  const states = useT("states");
  const online = useOnline();
  const list = useWinnersPages(api);
  const loading = list.data === undefined && !list.isError;
  return (
    <main data-desktop-winners="" className={WINNERS_PAGE}>
      {!online && list.data !== undefined ? (
        <Banner tone="offline" text={states("offTitle")} />
      ) : null}
      <div className={WRAP}>
        <WinnersHead aside={loading ? <SlowNote /> : null} />
        <Body list={list} />
        {loading ? null : <Band />}
      </div>
    </main>
  );
}

function Body({ list }: { list: List }) {
  const t = useT("winners");
  const common = useT("common");
  if (list.isError && list.data === undefined) {
    const retry = () => void list.refetch();
    return (
      <div className={styles.state}>
        {toProblem(list.error).code === "NETWORK" ? (
          <States state="offline" onRetry={retry} retryBusy={list.isFetching} />
        ) : (
          <GenericError onRetry={retry} busy={list.isFetching} />
        )}
      </div>
    );
  }
  if (list.data === undefined) return <CardsSkeleton />;
  const winners = list.data.pages.flatMap((page) => page.items);
  if (winners.length === 0) {
    return (
      <div className={styles.empty}>
        <EmptyState icon={<TrophyIcon />} title={t("empty")} />
        <ShellLink href="/drops/" className={`${styles.emptyLink} focus-ring`}>
          {t("desk.seeAll")}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      </div>
    );
  }
  return (
    <>
      <ul data-winners-grid="" className={WINNERS_GRID}>
        {winners.map((winner) => (
          <li key={winner.dropId}>
            <DeskWinnerCard winner={winner} />
          </li>
        ))}
      </ul>
      {list.hasNextPage ? (
        <div className={styles.more}>
          {list.isFetchNextPageError ? (
            // The phone's line (F31a review Q5): a failed Show more says so.
            <p role="status" className={styles.moreError}>
              {common("errorTitle")}
            </p>
          ) : null}
          <Button
            variant="quiet"
            onClick={() => void list.fetchNextPage()}
            loading={list.isFetchingNextPage}
            className={styles.moreButton}
          >
            {t("desk.more")}
          </Button>
        </div>
      ) : null}
    </>
  );
}

function ShieldCheck() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
      <path d="M8.5 12l2.5 2.5 4.5-5" />
    </svg>
  );
}

/** "Check any win": open a result and see every bid; → the desktop Fairness page (F99). */
function Band() {
  const t = useT("winners");
  const id = useId();
  return (
    <section aria-labelledby={id} data-check-band="" className={styles.band}>
      <span aria-hidden="true" className={styles.bandIcon}>
        <ShieldCheck />
      </span>
      <div className={styles.bandText}>
        <h2 id={id} className={styles.bandTitle}>
          {t("desk.logT")}
        </h2>
        <p className={styles.bandBody}>{t("desk.logB")}</p>
      </div>
      <ShellLink href="/fairness/" className={styles.bandLink}>
        {t("desk.logCta")}
        <span aria-hidden="true">&nbsp;›</span>
      </ShellLink>
    </section>
  );
}
