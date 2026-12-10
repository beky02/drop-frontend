"use client";

// Winners on desktop (F100; the owner's boards "Desktop · Winners" and "Desktop · Winners · guest", 1440 px; from
// 1024 px), in the shell's desktop chrome (the top bar above, Winners current; the footer under it):
// - the header: "Winners" (40/48) and the board's line; at its right the 3 number cards from the first page's `stats`
//   (F100b, 0.13.46: null below 10 winners, on later pages and when the server couldn't count: no cards);
// - the chips (F100b): All, then the first page's `filters` with their counts, the URL on `?type=` (replaced, never
//   pushed); each chip pages with its own cursor (one read per chip); null filters: no chips (chips.ts);
// - the winner cards three across, one per `GET /winners` item, newest first (desk-winner-card.tsx);
// - "Show more winners": the chip's next page by its `nextCursor` (pages of 20), gone on the last;
// - the dark "Check any win" band → F99's desktop Fairness.
// The chip's read is this chunk's (`winnersPagesQuery(api, "", chip)`; the chip from `?type=`, read here inside the lazy
// boundary's Suspense); All's is the same key WinnersScreen observes above the layout switch (F100 review Q1), so All
// is still one read. A chip's next answer replaces the last one dimmed, never a blank page. States (F100 plan D6):
// loading (the header, the chips' and 6 cards' shapes, as the first paint), no winners (the phone's line and All
// drops), a chip with none (its line; All is in the row), the error and offline G-states, the offline banner.
import {
  toProblem,
  winnersPagesQuery,
  type ApiClient,
  type WinnersChip,
  type WinnersPage,
} from "@drop/api";
import { useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import { States, noBreak } from "@drop/ui";
import { Banner, Button, EmptyState, TrophyIcon } from "@drop/ui/kit";
import {
  keepPreviousData,
  useInfiniteQuery,
  type InfiniteData,
  type UseInfiniteQueryResult,
} from "@tanstack/react-query";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId } from "react";
import { GenericError } from "../../../components/generic-error";
import { useOnline } from "../../../lib/use-online";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { ShellLink } from "../../../shell/shell-link";
import { CHIP_KEY, chipFromParam, chipRow, paramOf, type ChipCell } from "./chips";
import { DeskWinnerCard } from "./desk-winner-card";
import styles from "./desktop.module.css";
import {
  CardsSkeleton,
  ChipsSkeleton,
  WINNERS_CHIPS,
  WINNERS_GRID,
  WINNERS_PAGE,
  WinnersHead,
} from "./winners-skeleton";

type List = UseInfiniteQueryResult<InfiniteData<WinnersPage>>;

/** The chip in the URL (`?type=`), and a way to choose one (replaced: a chip is no history entry; no scroll). */
function useChip(): [WinnersChip | null, (chip: WinnersChip | null) => void] {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const chip = chipFromParam(params.get("type"));
  const choose = (next: WinnersChip | null) => {
    const param = paramOf(next);
    router.replace(param === null ? pathname : `${pathname}?type=${param}`, { scroll: false });
  };
  return [chip, choose];
}

export function DesktopWinners({ api }: { api: ApiClient }) {
  const states = useT("states");
  const online = useOnline();
  const [chip, setChip] = useChip();
  const list = useInfiniteQuery({
    ...winnersPagesQuery(api, "", chip),
    // The last chip's answer stays (dimmed) while the next chip's first page loads.
    placeholderData: keepPreviousData,
  });
  const loading = list.data === undefined && !list.isError;
  // The first page's figures (a server before 0.13.46 sends neither: absent is null).
  const first = list.data?.pages[0];
  const stats = first?.stats ?? null;
  const row = loading ? null : chipRow(first?.filters, chip);
  return (
    <main data-desktop-winners="" className={WINNERS_PAGE}>
      {!online && list.data !== undefined ? (
        <Banner tone="offline" text={states("offTitle")} />
      ) : null}
      <div className={WRAP}>
        <WinnersHead aside={stats ? <Stats stats={stats} /> : undefined} />
        {loading ? <ChipsSkeleton /> : null}
        {row ? <Chips row={row} chip={chip} onChoose={setChip} /> : null}
        <Body list={list} chip={chip} />
        {loading ? null : <Band />}
      </div>
    </main>
  );
}

/**
 * The 3 number cards (the board's: the value 26 px over its label): prizes won, in prizes, the average a winner spent.
 * The server's own figures (AWARDED and FULFILLED drops, the owner's "Awarded + delivered only"), amounts via formatEtb.
 */
function Stats({ stats }: { stats: NonNullable<WinnersPage["stats"]> }) {
  const t = useT("winners");
  const etb = useFormatEtb();
  const num = useFormatNumber();
  const cards = [
    { key: "won", value: num(stats.prizesWon), label: t("desk.stats.won") },
    {
      key: "value",
      value: noBreak(etb(stats.totalPrizeValueSantim)),
      label: t("desk.stats.value"),
    },
    { key: "avg", value: noBreak(etb(stats.averageSpentSantim)), label: t("desk.stats.avg") },
  ];
  return (
    <dl data-stats="" className={styles.stats}>
      {cards.map((card) => (
        <div key={card.key} data-stat={card.key} className={styles.stat}>
          <dt className={styles.statLabel}>{card.label}</dt>
          <dd className={styles.statValue}>{card.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The chips: toggle buttons (48 px targets, the board's 40 px pills: the chosen one dark), counts as the server's. */
function Chips({
  row,
  chip,
  onChoose,
}: {
  row: ChipCell[];
  chip: WinnersChip | null;
  onChoose: (chip: WinnersChip | null) => void;
}) {
  const t = useT("winners");
  const num = useFormatNumber();
  return (
    <div role="group" aria-label={t("desk.chipsLabel")} data-chips="" className={WINNERS_CHIPS}>
      {row.map((cell) => {
        const chosen = cell.chip === chip;
        return (
          <button
            key={cell.chip ?? "all"}
            type="button"
            aria-pressed={chosen}
            data-chip={cell.chip ?? "all"}
            // The chosen chip again: nothing to change (no same-URL navigation; review Q5).
            onClick={chosen ? undefined : () => onChoose(cell.chip)}
            className={`${styles.chipButton} focus-ring`}
          >
            {/* One text, so the name reads as shown ("Phones · 58"). */}
            <span className={chosen ? `${styles.pill} ${styles.pillOn}` : styles.pill}>
              {t(CHIP_KEY[cell.chip ?? "all"])}
              {cell.count === undefined ? null : ` · ${num(cell.count)}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Body({ list, chip }: { list: List; chip: WinnersChip | null }) {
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
  // The last chip had none and the next one's answer isn't in: the skeleton, never an empty state (review Q1).
  if (winners.length === 0 && list.isPlaceholderData) return <CardsSkeleton />;
  if (winners.length === 0 && chip !== null) {
    // A chip with no winners (a link's, or one the counts haven't caught up with): its line; All is in the row.
    return (
      <div data-empty-chip="" className={styles.empty}>
        <EmptyState icon={<TrophyIcon />} title={t("desk.emptyChip")} />
      </div>
    );
  }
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
      <ul
        data-winners-grid=""
        aria-busy={list.isPlaceholderData}
        className={list.isPlaceholderData ? `${WINNERS_GRID} ${styles.dim}` : WINNERS_GRID}
      >
        {winners.map((winner) => (
          <li key={winner.dropId} className={styles.cell}>
            <DeskWinnerCard winner={winner} />
          </li>
        ))}
      </ul>
      {list.hasNextPage && !list.isPlaceholderData ? (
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
