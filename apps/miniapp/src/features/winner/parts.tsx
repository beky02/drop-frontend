"use client";

// What the Winner page's two layouts share (F103): the reads, the page's state, the formats the boards write (the ended
// line, a bid's server time to the millisecond, a fee without "ETB", the entry + bids line), Copy link (plan D6) and the
// boards' small glyphs. No layout here: the phone page (winner-screen.tsx) and the desktop chunk (desktop/) draw their own.
import {
  FINAL_GC_MS,
  bidPagesQuery,
  dropQuery,
  resultQuery,
  toProblem,
  winnersQuery,
  type ApiClient,
  type Schemas,
} from "@drop/api";
import { toEthiopian } from "@drop/core-ts";
import {
  TIME_ZONE,
  useFormatDate,
  useFormatEtb,
  useFormatNumber,
  useLocale,
  useT,
} from "@drop/i18n";
import { States, noBreak } from "@drop/ui";
import { Button } from "@drop/ui/kit";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { GenericError } from "../../components/generic-error";
import { useConfig } from "../../config/use-config";
import { addisDay } from "../../lib/addis-date";
import { useShowsCount } from "../home/launch-mode";
import { useToasts } from "../../state/toasts";
import { copyDropLink, dropShareUrl } from "../share/share-link";
import { bidClock } from "./bid-clock";
import { lockedAt, spendLine, winnerView, type WinnerView } from "./winner-view";

/** Rows shown before "Show all" (the boards' 6). */
export const FIRST_ROWS = 6;

/**
 * The page's reads (plan D9), held above the layout switch so the read the exported phone page sends while it hydrates
 * is the one the desktop chunk shows (F100 review Q1). All token-less (the shared answers, B31): the drop (seeded by the
 * by-code lookup), its result (no `mine`: a public page), the log's pages only once the result says there are bids, and
 * the latest winners (Home's first page, its key). Final data is read once and kept (F75 R8); nothing polls.
 */
export function useWinnerPage(api: ApiClient, dropId: string, code: string | null) {
  const drop = useQuery({ ...dropQuery(api, dropId), gcTime: FINAL_GC_MS });
  const result = useQuery({
    ...resultQuery(api, dropId, false),
    refetchOnMount: refetchPendingOnMount,
  });
  // A result exists only for an ended drop: its log is public and final then.
  const over = result.data != null;
  const log = useInfiniteQuery({
    ...bidPagesQuery(api, dropId, false, over),
    enabled: result.data != null && result.data.totalBids > 0,
  });
  const winners = useQuery(winnersQuery(api));
  return { dropId, code, drop, result, log, winners };
}
export type WinnerPage = ReturnType<typeof useWinnerPage>;

/**
 * A result not in yet (409 → null) is asked again whenever the page opens (F103 review Q1): one read per open, no
 * polling; a result that is in follows its lifetime as usual.
 */
export function refetchPendingOnMount(query: { state: { data: unknown } }): boolean | "always" {
  return query.state.data === null ? "always" : true;
}

export type PageState =
  | { kind: "loading" }
  | { kind: "notFound" }
  | { kind: "failed"; offline: boolean; retry: () => void; busy: boolean }
  | {
      kind: "ready";
      drop: Schemas["DropDetail"];
      /** Null while the drop isn't over or settled (pending). */
      result: Schemas["DropResult"] | null;
      view: WinnerView;
    };

/**
 * The page's state from the drop's and the result's reads: either failing with nothing to show is the page's error (a
 * 404 or a bad id: not found), else loading until both answered.
 */
export function pageState({ drop, result }: Pick<WinnerPage, "drop" | "result">): PageState {
  const failed =
    drop.isError && !drop.data
      ? drop.error
      : result.isError && result.data === undefined
        ? result.error
        : null;
  if (failed) {
    const code = toProblem(failed).code;
    if (code === "NOT_FOUND" || code === "VALIDATION") return { kind: "notFound" };
    return {
      kind: "failed",
      offline: code === "NETWORK",
      retry: () => {
        if (drop.isError) void drop.refetch();
        if (result.isError) void result.refetch();
      },
      busy: drop.isFetching || result.isFetching,
    };
  }
  if (!drop.data || result.data === undefined) return { kind: "loading" };
  return {
    kind: "ready",
    drop: drop.data,
    result: result.data,
    view: winnerView(result.data, drop.data.status),
  };
}

/**
 * "Ended Tue, Dec 8 · 8:31 PM · Hidar 29, 2019 E.C." / "ማክሰኞ ኅዳር 29 ቀን 2019 ዓ.ም. · 8:31 ከሰዓት ተጠናቀቀ" (the boards' line,
 * the app's Ethiopian date and times), in Addis time whatever the phone's zone.
 */
export function useEndedLine(): (iso: string) => string {
  const t = useT("winner");
  const common = useT("common");
  const locale = useLocale();
  const formatDate = useFormatDate();
  return useCallback(
    (iso: string) => {
      const day = new Intl.DateTimeFormat(locale, {
        timeZone: TIME_ZONE,
        ...(locale === "am"
          ? { weekday: "long" }
          : { weekday: "short", month: "short", day: "numeric" }),
      }).format(new Date(iso));
      const [year, month, date] = addisDay(iso).split("-").map(Number) as [number, number, number];
      const eth = toEthiopian({ year, month, day: date });
      const ethiopian = common("dateEthiopian", {
        month: common(`ethMonth.${eth.month}` as "ethMonth.1"),
        day: String(eth.day),
        year: String(eth.year),
      });
      // The time never leaves its AM/PM at a line's end (the date line's rule).
      const time = formatDate(iso, "clock").replace(/(\d{1,2}:\d{2}) /g, "$1 ");
      return t("ended", { day, time, ethiopian });
    },
    [common, formatDate, locale, t],
  );
}

/** A bid's server time to the millisecond, "8:31:37.412 PM" (the desktop log's column), in Addis time. */
export function useMsTime(): (iso: string) => string {
  const locale = useLocale();
  return useCallback(
    (iso: string) =>
      new Intl.DateTimeFormat(locale, {
        timeZone: TIME_ZONE,
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        fractionalSecondDigits: 3,
      }).format(new Date(iso)),
    [locale],
  );
}

/**
 * "ETB 10 entry + 5 bids (2, 3, 5, 8, 10)" for the winner (plan D5), or null when it wouldn't add up to the server's
 * spend. The fees as the How page writes its chips: each `formatEtb` amount without its "ETB".
 */
export function useSpentNote(): (
  drop: Pick<Schemas["DropDetail"], "entryFeeSantim" | "ladderSantim">,
  result: Pick<Schemas["DropResult"], "winnerBidsUsed" | "winnerSpentSantim">,
) => string | null {
  const t = useT("winner");
  const etb = useFormatEtb();
  return useCallback(
    (drop, result) => {
      const line = spendLine({
        entryFeeSantim: drop.entryFeeSantim,
        ladderSantim: drop.ladderSantim,
        bidsUsed: result.winnerBidsUsed,
        spentSantim: result.winnerSpentSantim,
      });
      if (line === null) return null;
      const fees = line.feesSantim.map((fee) => etb(fee).replace(/^ETB\s+/, ""));
      return t("spentNote", {
        entry: noBreak(etb(line.entrySantim)),
        bids: line.feesSantim.length,
        fees: fees.join(t("feeSep")),
      });
    },
    [etb, t],
  );
}

/**
 * Copy link (plan D6, G4's): the drop's share page from `/config`'s share host and the code, to the clipboard, with the
 * app's toasts; null (no Share) when there is no link. The cached config, read only without one (F75 D5).
 */
export function useShare(api: ApiClient, code: string | null): (() => void) | null {
  const detail = useT("detail");
  const push = useToasts((state) => state.push);
  const url = dropShareUrl(useConfig(api, { readOnMount: false }).links.shareHost, code);
  if (url === null) return null;
  return () => {
    void copyDropLink(url).then((outcome) =>
      push(
        outcome === "copied"
          ? { title: detail("copied") }
          : { title: detail("shareFailed"), tone: "error" },
      ),
    );
  };
}

/** The tiles' values (plan D4): prize worth and Players only when they can be shown, the server's spend and total. */
export function useTiles(drop: Schemas["DropDetail"], result: Schemas["DropResult"]) {
  const t = useT("winner");
  const common = useT("common");
  const etb = useFormatEtb();
  const num = useFormatNumber();
  const showsCount = useShowsCount();
  const handle = result.winnerHandle ?? "";
  const tiles: { key: string; label: string; value: string; gold?: boolean }[] = [];
  const worth = drop.product.referencePriceSantim;
  if (worth != null)
    tiles.push({ key: "worth", label: common("prizeWorth"), value: noBreak(etb(worth)) });
  if (result.winnerSpentSantim != null) {
    tiles.push({
      key: "spent",
      label: t("spentTile", { handle }),
      value: noBreak(etb(result.winnerSpentSantim)),
      gold: true,
    });
  }
  if (showsCount(drop.registeredCount, drop.status)) {
    tiles.push({ key: "players", label: t("players"), value: num(drop.registeredCount) });
  }
  tiles.push({ key: "bids", label: t("bids"), value: num(result.totalBids) });
  return tiles;
}

/** The log's rows as the page shows them (plan D10): the first 6, then every row read so far. */
export function useShownRows(page: WinnerPage) {
  const [all, setAll] = useState(false);
  const rows = page.log.data?.pages.flatMap((p) => p.items) ?? [];
  return { rows: all ? rows : rows.slice(0, FIRST_ROWS), all, showAll: () => setAll(true) };
}

/**
 * Under the log (plan D10): "Show all N bids" while 6 rows show, then "Load earlier bids" while pages remain, with a
 * failed page's line over it; nothing once every bid shows.
 */
export function LogMore({
  page,
  total,
  all,
  onShowAll,
  className,
  failedClassName,
}: {
  page: WinnerPage;
  total: number;
  all: boolean;
  onShowAll: () => void;
  className?: string;
  failedClassName?: string;
}) {
  const t = useT();
  const { log } = page;
  if (!log.data) return null;
  if (!all) {
    if (total <= FIRST_ROWS) return null;
    return (
      <Button variant="quiet" onClick={onShowAll} className={className}>
        {t("winner.showAll", { count: total })}
      </Button>
    );
  }
  // Every bid read already (a last page of exactly 50): no "Load earlier" and no empty read (review Q7).
  const read = log.data.pages.reduce((count, p) => count + p.items.length, 0);
  if (!log.hasNextPage || read >= total) return null;
  return (
    <>
      {log.isFetchNextPageError ? (
        <p role="status" className={failedClassName}>
          {t("fairness.moreFailed")}
        </p>
      ) : null}
      <Button
        variant="quiet"
        onClick={() => void log.fetchNextPage()}
        loading={log.isFetchingNextPage}
        className={className}
      >
        {t("bidLog.more")}
      </Button>
    </>
  );
}

/** Fairness checks (no staff line: staff blocking isn't built, the spec): stamped, and locked at `closedAt`. */
export function useChecks(result: Schemas["DropResult"]): string[] {
  const t = useT("winner");
  const formatDate = useFormatDate();
  const locked = lockedAt(result);
  return [
    t("checkStamped"),
    ...(locked ? [t("checkLocked", { time: formatDate(locked, "time") })] : []),
  ];
}

/** The boards' trophy (the WINNER chip, the end row), decorative. */
export function TrophyGlyph({ className }: { className?: string }) {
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
      className={className}
    >
      <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
      <path d="M17 6h3v1a3 3 0 0 1-3 3M7 6H4v1a3 3 0 0 0 3 3" />
    </svg>
  );
}

/** The boards' crown on a spent chip, decorative. */
export function CrownGlyph({ className }: { className?: string }) {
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
      className={className}
    >
      <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />
    </svg>
  );
}

/**
 * A bid's clock (F100b, request 029), the phone row's line and the desktop table's cell: "0:03 → 0:10", in `redClassName`
 * at 0:01 or less; "—" when the server can't say (either member null).
 */
export function BidClock({
  bid,
  className,
  redClassName,
}: {
  bid: Schemas["PublicBid"];
  className: string | undefined;
  redClassName: string | undefined;
}) {
  const clock = bidClock(bid);
  return (
    <span
      data-clock={clock ? (clock.red ? "red" : "") : "none"}
      className={[className, clock?.red ? redClassName : undefined].filter(Boolean).join(" ")}
    >
      {clock ? noBreak(`${clock.left} → ${clock.after}`) : "—"}
    </span>
  );
}

/** The log's first page failed: the app's offline state when the network is down, else Couldn't load (review Q2). */
export function LogError({ page }: { page: WinnerPage }) {
  const { log } = page;
  const retry = () => void log.refetch();
  return toProblem(log.error).code === "NETWORK" ? (
    <States state="offline" onRetry={retry} retryBusy={log.isFetching} />
  ) : (
    <GenericError onRetry={retry} busy={log.isFetching} />
  );
}
