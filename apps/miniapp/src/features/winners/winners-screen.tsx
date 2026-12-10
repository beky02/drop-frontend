"use client";

// G3 Winners (F31a; boards.md §2): a tab screen (the shell's AppHeader and BottomNav). The latest winner as the hero
// with the proof link, earlier winners as rows opening their results, a search by prize or code (never a phone, O23),
// cursor paging, and the fairness card. Public: no session needed. The winner's mask only from `winnerPhoneMask` (opted
// in), the delivery photo only over https; "Won for" is the API's `winnerSpentSantim` (the owner, 28 Nov 2026).
// From 1024 px (F100): the owner's desktop board (desktop/), its own lazy chunk; below, this page, unchanged but for its
// `<main>` landmark (backlog F88).
import {
  WINNERS_Q_MAX,
  isPhoneLikeSearch,
  toProblem,
  winnersPagesQuery,
  winnersSearchText,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { useDateLine, useFormatEtb, useT } from "@drop/i18n";
import { States, noBreak, useNow } from "@drop/ui";
import {
  Avatar,
  Button,
  EmptyState,
  MaskedPhone,
  Photo,
  SearchField,
  SearchIcon,
  Skeleton,
  TrophyIcon,
  safePhoto,
} from "@drop/ui/kit";
import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { GenericError } from "../../components/generic-error";
import { LazyBoundary } from "../../components/lazy-boundary";
import { api as appApi } from "../../lib/api";
import { resultHref } from "../../lib/result-href";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { ShellLink } from "../../shell/shell-link";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { DeliveredPill } from "./delivered-pill";
import { LazyDesktopWinners } from "./desktop/desktop-winners-lazy";
import { WinnersSkeleton } from "./desktop/winners-skeleton";
import { httpsPhoto } from "./https-photo";

export interface WinnersDeps {
  api?: ApiClient;
}

/** How long typing settles before the search is sent (F31: debounced). */
export const SEARCH_DEBOUNCE_MS = 300;

type Winner = Schemas["Winner"];

/**
 * The first page and its cursor, no search, no chip: the desktop page's All and the phone's read when nothing is typed
 * (one key, one 10 min lifetime, plan D2). WinnersScreen observes it above the layout switch, so the read sent while the
 * exported phone page hydrates is the one the desktop page shows (review Q1: owned by a layout, it was cancelled and
 * sent again).
 */
export function useWinnersPages(api: ApiClient) {
  return useInfiniteQuery(winnersPagesQuery(api, ""));
}

const inApp = (href: string | null): `/${string}` =>
  href !== null && href.startsWith("/") ? (href as `/${string}`) : "/winners/";

/** The board's tag on the code chip (boards.md §2.7), decorative. */
function Tag() {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="size-3.25 shrink-0 fill-none stroke-current stroke-2"
      strokeLinejoin="round"
    >
      <path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9z" />
      <circle cx="8" cy="8" r="1.5" />
    </svg>
  );
}

/** The board's crown (boards.md §2.7), decorative. */
function Crown({ className }: { className: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`fill-none stroke-current stroke-2 ${className}`}
      strokeLinejoin="round"
    >
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
    </svg>
  );
}

/**
 * The page's layout (F100 plan D1; All drops' way, F94 plan D7 + F98 plan D2): from 1024 px the owner's desktop board,
 * its own chunk (the phone page if it can't load); below, the phone page. The exported HTML and the first render are the
 * phone's (the width isn't known before), hidden from 1024 px, where the desktop skeleton shows by CSS, so a wide window
 * never flashes the phone page. A desktop chunk that failed on this visit brings the phone page back at every width.
 */
export function WinnersScreen({ api = appApi }: WinnersDeps) {
  const failed = useDesktopFailed();
  const desktop = useDesktopLayout();
  const desktopLoading = useDesktopLoading();
  // All's first page, observed above the switch (F100 review Q1): the read the hydrating phone page sends is the one the
  // desktop page shows for All, never cancelled and sent again. A chip's read is the desktop chunk's (F100b).
  useWinnersPages(api);
  if (desktop) {
    return (
      <LazyBoundary
        fallback={<WinnersPhone api={api} hidden={false} />}
        holding={<WinnersSkeleton />}
        onFail={reportDesktopFailure}
      >
        <LazyDesktopWinners api={api} />
      </LazyBoundary>
    );
  }
  return (
    <>
      <WinnersPhone api={api} hidden={!failed} />
      {desktopLoading ? (
        <div className="hidden lg:block">
          <WinnersSkeleton />
        </div>
      ) : null}
    </>
  );
}

/** The phone page (G3, F31a); `hidden` from 1024 px, where the desktop page shows. */
function WinnersPhone({ api, hidden }: { api: ApiClient; hidden: boolean }) {
  const t = useT("winners");
  const fairness = useT("fairness");
  const common = useT("common");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQ(winnersSearchText(typed)), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [typed]);
  // A phone number is never searched (the contract: it finds nothing): answered here, never sent (review SEC1, C4).
  const phoneLike = isPhoneLikeSearch(q);
  const list = useInfiniteQuery({
    ...winnersPagesQuery(api, q),
    enabled: !phoneLike,
    // The last answer stays (dimmed) while a new search loads: no blank screen at each pause in typing (review Q6).
    placeholderData: keepPreviousData,
  });
  const winners = list.data?.pages.flatMap((page) => page.items) ?? [];
  const [hero, ...earlier] = winners;

  let body;
  if (phoneLike) {
    body = <EmptyState icon={<SearchIcon />} title={t("noResults", { q })} />;
  } else if (list.isError && !list.data) {
    const retry = () => void list.refetch();
    body =
      toProblem(list.error).code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={list.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={list.isFetching} />
      );
  } else if (!list.data) {
    body = (
      <div aria-busy="true" className="flex flex-col gap-s-4">
        <Skeleton variant="card" />
        <div className="rounded-v2-card bg-white p-2.5">
          <Skeleton variant="row" count={2} />
        </div>
      </div>
    );
  } else if (!hero) {
    body = (
      <EmptyState
        icon={q === "" ? <TrophyIcon /> : <SearchIcon />}
        title={q === "" ? t("empty") : t("noResults", { q })}
      />
    );
  } else {
    body = (
      <div
        aria-busy={list.isPlaceholderData}
        className={`flex flex-col gap-s-4 ${list.isPlaceholderData ? "opacity-60" : ""}`}
      >
        <section aria-labelledby="latest-winner" className="flex flex-col gap-s-4">
          <h2 id="latest-winner" className="text-h3 text-text">
            {t("latest")}
          </h2>
          <WinnerHero winner={hero} />
        </section>
        {earlier.length > 0 ? (
          <section aria-labelledby="earlier-winners" className="mt-s-4 flex flex-col gap-s-4">
            <h2 id="earlier-winners" className="text-h3 text-text">
              {t("earlier")}
            </h2>
            <ul className="flex flex-col gap-s-4">
              {earlier.map((winner) => (
                <WinnerRow key={winner.dropId} winner={winner} />
              ))}
            </ul>
          </section>
        ) : null}
        {list.hasNextPage ? (
          <>
            {list.isFetchNextPageError ? (
              // The existing generic line (review Q5): a failed Show more says so.
              <p role="status" className="text-center text-caption text-red-text">
                {common("errorTitle")}
              </p>
            ) : null}
            <Button
              variant="quiet"
              onClick={() => void list.fetchNextPage()}
              loading={list.isFetchingNextPage}
            >
              {fairness("showMore")}
            </Button>
          </>
        ) : null}
      </div>
    );
  }

  return (
    <main className={`flex flex-col gap-s-4 px-page-x pt-s-3 pb-s-9 ${hidden ? "lg:hidden" : ""}`}>
      <p className="text-caption text-text-3">{t("sub")}</p>
      <SearchField
        value={typed}
        // At most 60 characters as the contract counts them (code points; review C3).
        onChange={(value) => setTyped(Array.from(value).slice(0, WINNERS_Q_MAX).join(""))}
        placeholder={t("search")}
        label={t("search")}
      />
      {body}
      <FairnessCard />
    </main>
  );
}

/** "Won for ETB 63" (the existing approved label, the API's amount) and "Won with · 6 bids" (no money): the owner. */
function useSpend(winner: Winner) {
  const winners = useT("winners");
  const result = useT("result");
  const fairness = useT("fairness");
  const formatEtb = useFormatEtb();
  return {
    wonFor: result("wonFor"),
    spent: noBreak(formatEtb(winner.winnerSpentSantim)),
    wonWith: `${winners("wonWith")} · ${fairness("bids", { count: winner.winnerBidsUsed })}`,
  };
}

/** The latest winner (boards.md §2.7): the photo stage, the product and code, the stats, the winner, the proof link. */
function WinnerHero({ winner }: { winner: Winner }) {
  const t = useT("winners");
  const common = useT("common");
  const formatEtb = useFormatEtb();
  const dateLine = useDateLine();
  const now = useNow(60_000);
  const spend = useSpend(winner);
  const photo =
    httpsPhoto(winner.deliveryPhotoUrl) ?? safePhoto(winner.imageMedium ?? winner.image);
  const bidsHref = inApp(resultHref(winner));
  return (
    <article data-hero className="flex flex-col gap-s-4 rounded-sheet bg-white p-s-4 shadow-float">
      <div className="relative flex h-50 items-center justify-center overflow-hidden rounded-v2-btn bg-line-soft">
        {photo ? (
          <Photo
            data-photo={photo === winner.deliveryPhotoUrl ? "delivery" : "product"}
            src={photo}
            alt=""
            className={
              photo === winner.deliveryPhotoUrl
                ? "size-full object-cover"
                : "h-36 w-auto object-contain"
            }
          />
        ) : null}
        {now !== null ? (
          <span className="absolute top-s-4 left-s-4 inline-flex h-7 items-center gap-1.5 rounded-pill bg-text px-s-4 text-micro font-bold text-white">
            <Crown className="size-3.25 text-yellow-strong" />
            {dateLine(winner.closedAt, now)}
          </span>
        ) : null}
        <DeliveredPill
          winner={winner}
          label={t("delivered")}
          className="absolute top-s-4 right-s-4"
        />
      </div>
      <div className="px-0.5">
        <h3 className="text-v2-title text-text">{winner.productName}</h3>
        <span className="mt-s-2 inline-flex h-7 items-center gap-1.5 rounded-sm bg-paper px-s-4 text-micro font-bold text-text-2 tabular-nums inset-shadow-ring-1">
          <Tag />
          {winner.code}
        </span>
      </div>
      <dl className="grid grid-cols-2 gap-s-4 rounded-v2-card bg-paper px-s-5 py-s-4">
        {winner.referencePriceSantim !== null ? (
          <div className="min-w-0">
            <dt className="text-micro text-text-3">{common("prizeWorth")}</dt>
            <dd data-prize-worth className="text-h2 font-extrabold text-text tabular-nums">
              {noBreak(formatEtb(winner.referencePriceSantim))}
            </dd>
          </div>
        ) : null}
        <div
          className={
            winner.referencePriceSantim !== null ? "min-w-0 border-l border-line pl-s-4" : "min-w-0"
          }
        >
          <dt className="text-micro text-text-3">{spend.wonFor}</dt>
          <dd data-won-for className="text-h2 font-extrabold text-link tabular-nums">
            {spend.spent}
          </dd>
          <dd data-won-with className="text-micro text-text-3">
            {spend.wonWith}
          </dd>
        </div>
      </dl>
      <div className="flex items-center gap-s-4 px-0.5">
        <Avatar nickname={winner.winnerHandle} size="lg" decorative />
        <div className="min-w-0 flex-1">
          <b className="block truncate text-body-l text-text">{winner.winnerHandle}</b>
          <MaskedPhone phoneMask={winner.winnerPhoneMask} className="text-caption text-text-3" />
        </div>
        <span className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-pill bg-yellow-tint px-s-4 text-micro font-bold text-yellow-text">
          <Crown className="size-3.25" />
          {t("winner")}
        </span>
      </div>
      <Button href={bidsHref} Link={ShellLink}>
        {t("cta")}
      </Button>
    </article>
  );
}

/** An earlier winner (boards.md §2.8): opens its result (F31); "See every bid ›" opens the log. */
function WinnerRow({ winner }: { winner: Winner }) {
  const t = useT("winners");
  const common = useT("common");
  const formatEtb = useFormatEtb();
  const dateLine = useDateLine();
  const now = useNow(60_000);
  const spend = useSpend(winner);
  const photo = safePhoto(winner.imageSmall ?? winner.image);
  // Both the name and "See every bid ›" open the public Winner page (F103: its result and every bid).
  const href = inApp(resultHref(winner));
  return (
    <li data-winner-row className="flex gap-s-4 rounded-v2-card bg-white p-2.5 shadow-card">
      <span className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-box bg-line-soft">
        {photo ? <Photo src={photo} alt="" className="h-18 w-auto object-contain" /> : null}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* The board's first line: the Delivered pill (never shrunk), then the date (it wraps, never cut). */}
        <span className="flex flex-wrap items-center justify-between gap-x-1.5 gap-y-0.5">
          <DeliveredPill winner={winner} label={t("delivered")} />
          {now !== null ? (
            <span className="text-micro text-text-3">{dateLine(winner.closedAt, now)}</span>
          ) : null}
        </span>
        <ShellLink
          href={href}
          // A 48 px target (rule 10); the name itself truncates inside it.
          className="-my-s-3 flex min-h-12 min-w-0 items-center text-body-l font-bold text-text focus-ring"
        >
          <span className="truncate">{winner.productName}</span>
        </ShellLink>
        {winner.referencePriceSantim !== null ? (
          <span data-prize-worth className="text-caption text-text-2">
            {common("prizeWorth")} {noBreak(formatEtb(winner.referencePriceSantim))}
          </span>
        ) : null}
        {/* Wraps rather than cut "Verified · number hidden" (long in Amharic). */}
        <span className="text-micro break-words text-text-3">
          {winner.winnerHandle} ·{" "}
          <MaskedPhone phoneMask={winner.winnerPhoneMask} className="inline" />
        </span>
        <span data-row-spend className="text-micro text-text-3">
          {spend.wonFor} {spend.spent} · {spend.wonWith}
        </span>
        {/* The link drops under the chip when both don't fit (Amharic); the code never breaks. */}
        <div className="mt-1 flex flex-wrap items-center justify-between gap-x-1.5">
          <span className="inline-flex h-6 shrink-0 items-center rounded-sm bg-paper px-s-3 text-micro font-bold whitespace-nowrap text-text-2 tabular-nums inset-shadow-ring-1">
            {winner.code}
          </span>
          <ShellLink
            href={href}
            className="flex min-h-12 items-center text-caption font-bold whitespace-nowrap text-link focus-ring"
          >
            {t("cta")}
            <span aria-hidden="true">&nbsp;›</span>
          </ShellLink>
        </div>
      </div>
    </li>
  );
}

/** "How we keep it fair" (boards.md §2.9) → the fairness page. */
function FairnessCard() {
  const t = useT("winners");
  return (
    <ShellLink
      href="/fairness/"
      className="mt-s-4 flex items-center gap-s-4 rounded-v2-btn bg-white p-3.5 text-text inset-shadow-ring-1 focus-ring"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-green-tint text-green-text">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-4.5 fill-none stroke-current stroke-2"
          strokeLinejoin="round"
        >
          <path d="M12 3l8 3v6c0 4.5-3.4 8.2-8 9-4.6-.8-8-4.5-8-9V6z" />
          <path d="M8.5 12l2.5 2.5 4.5-5" />
        </svg>
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-body-s">{t("fairTitle")}</b>
        <span className="text-caption text-text-3">{t("fairSub")}</span>
      </span>
      <span aria-hidden="true" className="text-text-3">
        ›
      </span>
    </ShellLink>
  );
}
