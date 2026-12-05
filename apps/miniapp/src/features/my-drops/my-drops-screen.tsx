"use client";

// G2 My drops (`/me/drops?tab=active|finished`; the boards V2MyDrops, V2MyDropsFinished, V2MyDropsEmpty; F30b): every
// drop the player joined, from `GET /me/drops` in pages of 20.
// - Active: live cards on the drop's own clock (the cards' shared slots) with the server's numbers (the room's `you`
//   when followed, else the row's), and upcoming or moved rows.
// - Finished: one card per outcome with its next step.
// - Empty: Find a drop, and the open live drop with its own entry fee (the owner, 28 Nov 2026).
// Nothing is optimistic (rule 2), every amount is the API's (rule 3), and the money lines still pending in
// money-copy.md (a no-bids cancel's line, a no-winner row's line) stay out (plan D3; the owner, 28 Nov 2026).
// 0.13.24 (B22b, F30d): served in live mode too, the photo `imageSmall ?? image`, a LIVE row past its deadline "result
// coming".
import {
  dropsQuery,
  myDropsPagesQuery,
  queryKeys,
  toProblem,
  type ApiClient,
  type MyDropsTab,
  type Schemas,
} from "@drop/api";
import { useDateLine, useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import { serverNowMs } from "@drop/core-ts";
import { ChevronRightIcon, States, useNow } from "@drop/ui";
import { BackBar, Button, EmptyState, Photo, Skeleton, TrophyIcon, safePhoto } from "@drop/ui/kit";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { api as appApi, session as appSession } from "../../lib/api";
import type { Session } from "../../lib/session";
import { useSettledSession } from "../../lib/use-settled-session";
import { ROUTES } from "../../routes";
import { ShellLink } from "../../shell/shell-link";
import { cardHref } from "../drops/drop-card-action";
import { useEndedInCache } from "../drops/ended-drop";
import { stillToPlay } from "../drops/ended-statuses";
import { LiveClockText, useFollowedDrop } from "../drops/live-clock";
import { LiveSlotsProvider, useServerOffset } from "../drops/live-slots";
import { rowState } from "../home/your-drops";
import { useOverdue, type ReadAt } from "./use-overdue";
import { MyDropsTabs } from "./components/my-drops-tabs";
import { BackLink } from "../../lib/back";
import { useJoined, useSelectJoined } from "../drops/use-joined";

type Row = Schemas["MyDropRow"];

export interface MyDropsDeps {
  api?: ApiClient;
  session?: Session;
}

const RUNNING = new Set<Schemas["DropStatus"]>(["LIVE", "PAUSED"]);
/** Won and the prize is the player's: a FORFEITED drop's win isn't (drop-backend: check `status` first; plan D4). */
const WON_PRIZE = new Set<Schemas["DropStatus"]>(["AWARDED", "FULFILLED"]);
/** The practice link waits for the real practice screen (F35 gives `/practice` its `headingKey`), as Me's row. */
const PRACTICE_READY = ROUTES.some((route) => route.path === "/practice" && "headingKey" in route);

/** The server's now for a date line: the shared ticker plus the cards' pong offset (review L4), else a fallback. */
function useServerNow(intervalMs: number, fallbackMs: number): number {
  const now = useNow(intervalMs);
  const offset = useServerOffset();
  return now === null ? fallbackMs : serverNowMs({ clientNowMs: now, serverOffsetMs: offset ?? 0 });
}

/** A bare amount ("168", no "ETB"): "Spent ETB 28 of 168" (money-copy `myDrops.spent`). */
const bare = (formatted: string) => formatted.replace(/^ETB\s/, "");

export const tabOf = (value: string | null): MyDropsTab =>
  value === "finished" ? "finished" : "active";

/** The route: the tab from the URL (`?tab=`), read inside `<Suspense>` (static export). */
export function MyDropsRoute(deps: MyDropsDeps) {
  return (
    <Suspense fallback={<Frame tab="active" body={<Loading />} />}>
      <FromUrl {...deps} />
    </Suspense>
  );
}

function FromUrl({ api = appApi, session = appSession }: MyDropsDeps) {
  const params = useSearchParams();
  const tab = tabOf(params.get("tab"));
  // Not keyed by the tab: the tabs stay mounted across a switch, so the keyboard's focus stays on them (AC 2).
  return <MyDropsScreen tab={tab} api={api} session={session} />;
}

/** The page around a tab's content: the back bar (its h1), the tabs, and the panel. */
function Frame({ tab, body }: { tab: MyDropsTab; body: ReactNode }) {
  const t = useT("myDrops");
  const router = useRouter();
  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <BackBar title={t("title")} backTo="/me/" Link={BackLink} />
      <main className="flex flex-col px-page-x pb-s-10">
        <MyDropsTabs
          tab={tab}
          onChange={(next) => router.replace(`/me/drops/?tab=${next}`, { scroll: false })}
        >
          {body}
        </MyDropsTabs>
      </main>
    </div>
  );
}

function MyDropsScreen({
  tab,
  api,
  session,
}: {
  tab: MyDropsTab;
  api: ApiClient;
  session: Session;
}) {
  const t = useT("myDrops");
  const common = useT("common");
  const { settled, signedIn } = useSettledSession(session);
  const pages = useInfiniteQuery({ ...myDropsPagesQuery(api, tab), enabled: signedIn });
  // The empty state's live row: the open live drops the drops list has (F26's query; rule 7 prices it from there).
  // The list is token-less (B31): "joined" from the user's own active drops (F64). An empty Active tab says they are in
  // none; an empty Finished tab doesn't, so there the row waits for that read and shows only once it knows them all.
  const joined = useJoined({ api, session }, { read: tab === "finished" });
  const select = useSelectJoined(joined);
  const live = useQuery({ ...dropsQuery(api, "live"), enabled: settled, select });
  const liveRow = tab === "active" || joined.known ? (live.data?.items ?? []) : [];

  let body: ReactNode;
  if (!settled || (signedIn && pages.isPending)) {
    body = <Loading />;
  } else if (signedIn && pages.isError && pages.data === undefined) {
    const code = toProblem(pages.error).code;
    const retry = () => void pages.refetch();
    body =
      code === "NETWORK" ? (
        <States state="offline" onRetry={retry} retryBusy={pages.isFetching} />
      ) : (
        <GenericError onRetry={retry} busy={pages.isFetching} />
      );
  } else {
    // On Active, an ended drop's row (an event's status in the cache) isn't shown (F75b); Finished shows every row.
    const all = pages.data?.pages.flatMap((page) => page.items) ?? [];
    const rows = tab === "active" ? all.filter(stillToPlay) : all;
    // Each row with the server's time of the read that brought it (its page's `X-Server-Time`).
    const readAt = new Map<string, ReadAt>(
      (pages.data?.pages ?? []).flatMap((page) =>
        page.items.map((row) => [
          row.dropId,
          { serverMs: page.readAtServerMs, clientMs: pages.dataUpdatedAt },
        ]),
      ),
    );
    body =
      rows.length === 0 ? (
        <Empty live={liveRow} />
      ) : (
        <>
          {tab === "active" ? (
            <ActiveList rows={rows} readAt={readAt} />
          ) : (
            <FinishedList rows={rows} />
          )}
          {pages.hasNextPage ? (
            <div className="mt-s-6 flex flex-col gap-s-3">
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
    <LiveSlotsProvider>
      <Frame tab={tab} body={body} />
    </LiveSlotsProvider>
  );
}

function Loading() {
  return (
    <div aria-busy="true" className="mt-s-7 flex flex-col gap-s-5">
      <Skeleton variant="card" />
      <Skeleton variant="card" />
    </div>
  );
}

function ActiveList({ rows, readAt }: { rows: Row[]; readAt: ReadonlyMap<string, ReadAt> }) {
  const t = useT("myDrops");
  const running = rows.filter((row) => RUNNING.has(row.status));
  const upcoming = rows.filter((row) => !RUNNING.has(row.status));
  return (
    <>
      {running.length > 0 ? (
        <>
          <p className="mx-s-1 mt-s-7 mb-s-3 text-caption font-bold text-text-3">{t("liveH")}</p>
          <ul className="flex flex-col gap-s-4">
            {running.map((row) => (
              <li key={row.dropId}>
                <LiveCard row={row} readAt={readAt.get(row.dropId) ?? null} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {upcoming.length > 0 ? (
        <>
          <p className="mx-s-1 mt-s-7 mb-s-3 text-caption font-bold text-text-3">{t("soonH")}</p>
          <ul className="flex flex-col gap-s-4">
            {upcoming.map((row) => (
              <li key={row.dropId}>
                <UpcomingRow row={row} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </>
  );
}

function Thumb({ url, size }: { url: string | null; size: "md" | "lg" }) {
  const photo = url ? safePhoto(url) : null;
  return (
    <div
      className={`${size === "lg" ? "size-16" : "size-14"} shrink-0 overflow-hidden rounded-box bg-stage`}
    >
      {photo ? (
        <Photo
          src={photo}
          alt=""
          decoding="async"
          referrerPolicy="no-referrer"
          className="size-full object-contain"
        />
      ) : null}
    </div>
  );
}

/** A live card: follows its drop for the clock and the user's fresh numbers (`you`), never a stale "leading". */
function LiveCard({ row, readAt }: { row: Row; readAt: ReadAt | null }) {
  const t = useT("myDrops");
  const common = useT("common");
  const etb = useFormatEtb();
  const { ref, live, followed } = useFollowedDrop(row.dropId);
  const you = followed ? live.you : null;
  // Its clock ran out, the result not in yet (0.13.24): "result coming", never Bid back.
  const overdue = useOverdue(row, live, followed, readAt);
  const state = rowState(row, you, overdue);
  // The drop closed, was cancelled or moved while the page is open (review L1): no outbid line, no Bid back, the
  // result instead. My drops is marked for its next read, not read here: the live store reads it for a drop the user is
  // in when it closes or is cancelled (lib/live.tsx), and a second read in the close's second is every player's (F75b).
  const ended = live.end !== null;
  const client = useQueryClient();
  useEffect(() => {
    if (ended)
      void client.invalidateQueries({ queryKey: queryKeys.myDropsRoot, refetchType: "none" });
  }, [ended, client]);
  const mine = {
    bidsUsed: you?.bidsUsed ?? row.mine.bidsUsed,
    maxBids: you?.maxBids ?? row.mine.maxBids,
    spentSantim: you?.spentSantim ?? row.mine.spentSantim,
  };
  // The snapshot's leader only together with a fresh `you`: never one time's leader with another's numbers (review L3).
  const leader = (you ? live.snapshot?.leaderHandle : null) ?? row.leaderHandle;
  const href = cardHref("/drop/live", { id: row.dropId, code: row.code }) ?? "/me/drops/";
  return (
    <article
      ref={ref}
      className="flex flex-col gap-s-4 rounded-lg bg-white p-s-5 shadow-card"
      aria-label={row.product.name}
    >
      <div className="flex gap-s-5">
        <Thumb url={row.product.imageSmall ?? row.product.image} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-s-2">
            <span className="inline-flex h-7 items-center gap-s-1 rounded-pill bg-red px-s-3 text-caption font-bold text-white">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-white" />
              {common("statusLive")}
            </span>
            <span className="inline-flex h-7 items-center rounded-pill bg-paper px-s-4 text-v2-body font-extrabold text-text tabular-nums inset-shadow-ring-1">
              <LiveClockText dropId={row.dropId} live={live} followed={followed} />
            </span>
          </div>
          <p className="mt-s-1 truncate text-v2-body font-bold text-text">{row.product.name}</p>
          {!ended && state.key === "mEnded" ? (
            <p className="mt-0.5 text-caption font-bold text-text-2">{t("resultComing")}</p>
          ) : !ended && (state.key === "mOut" || state.key === "mOutbid") && leader ? (
            <p className="mt-0.5 text-caption font-bold text-amber-text">
              {t("outbid", { handle: leader })}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex justify-between gap-s-3 text-caption text-text-3 tabular-nums">
        <span>{t("used", { used: mine.bidsUsed, max: mine.maxBids })}</span>
        <span>
          {t("spent", {
            spent: etb(mine.spentSantim),
            maxSpend: bare(etb(row.mine.maxSpendSantim)),
          })}
        </span>
      </div>
      {ended ? (
        <Button
          href={
            (cardHref("/drop/result", { id: row.dropId, code: row.code }) ??
              "/me/drops/") as `/${string}`
          }
          Link={ShellLink}
          variant="quiet"
        >
          {`${t("seeResult")} ›`}
        </Button>
      ) : (
        <Button href={href as `/${string}`} Link={ShellLink}>
          {state.key === "mOut" ? t("bidBack", { fee: etb(state.feeSantim) }) : t("enterLive")}
        </Button>
      )}
    </article>
  );
}

/** An upcoming or moved row: the waiting room. The date line on the server's clock (the cards' shared ticker). */
function UpcomingRow({ row }: { row: Row }) {
  const t = useT("myDrops");
  const dateLine = useDateLine();
  const when = dateLine(row.startAt, useServerNow(60_000, Date.parse(row.startAt)));
  const href = cardHref("/drop/wait", { id: row.dropId, code: row.code }) ?? "/me/drops/";
  return (
    <ShellLink
      href={href}
      className="flex min-h-21 items-center gap-s-5 rounded-lg bg-white py-s-4 pr-s-5 pl-s-4 text-text shadow-card focus-ring"
    >
      <Thumb url={row.product.imageSmall ?? row.product.image} size="md" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-v2-body font-bold">{row.product.name}</span>
        {row.postponedFromStartAt ? (
          // The moved line carries the new time: not twice (review D5).
          <span className="block text-caption font-semibold text-amber-text">
            {t("moved", { when })}
          </span>
        ) : (
          <span className="block text-caption text-text-2 tabular-nums">{when}</span>
        )}
        <span className="mt-s-1 inline-flex h-5.5 items-center rounded-pill bg-green-tint px-s-3 text-micro font-bold text-green-text">
          {t("paid")}
        </span>
      </span>
      <ChevronRightIcon aria-hidden="true" className="size-4.5 shrink-0 text-muted" />
    </ShellLink>
  );
}

type Finished =
  | { kind: "won"; claimed: boolean }
  | { kind: "forfeited" } // won, but the prize was forfeited: no Claim (plan D4, the owner)
  | { kind: "lost" }
  | { kind: "noWinner" }
  | { kind: "cancelled" };

/** What a finished row is, from the server's status first, then its outcome. */
export function finishedOf(row: Row): Finished {
  // A drop the funding gate postponed before 0.13.34 (it never started; every entry came back): read as the result
  // reads it, a cancel with its refund (the owner, 28 Nov 2026), never lost. Every postpone since is a new start.
  if (row.status === "CANCELLED" || row.status === "POSTPONED") return { kind: "cancelled" };
  if (row.status === "NO_WINNER") return { kind: "noWinner" };
  if (row.outcome?.won && WON_PRIZE.has(row.status)) {
    const claim = row.outcome.claimStatus;
    return { kind: "won", claimed: claim !== null && claim !== "UNCLAIMED" };
  }
  if (row.outcome?.won && row.status === "FORFEITED") return { kind: "forfeited" };
  return { kind: "lost" };
}

function FinishedList({ rows }: { rows: Row[] }) {
  return (
    <ul className="mt-s-7 flex flex-col gap-s-4">
      {rows.map((row) => (
        <li key={row.dropId}>
          <FinishedCard row={row} />
        </li>
      ))}
    </ul>
  );
}

function FinishedCard({ row }: { row: Row }) {
  const t = useT("myDrops");
  const etb = useFormatEtb();
  const dateLine = useDateLine();
  const at = row.deadlineAt ?? row.startAt;
  const now = useServerNow(60_000, Date.parse(at));
  const finished = finishedOf(row);
  const link = (path: "/claim" | "/claim/status" | "/drop/result") =>
    (cardHref(path, { id: row.dropId, code: row.code }) ?? "/me/drops/") as `/${string}`;
  const chip = {
    won: { text: t("wonChip"), tone: "bg-yellow-tint text-yellow-text" },
    // "Refunded" only when money came back (F66a, F59 M3): a free entry with no bids says Cancelled (home's approved line).
    cancelled: {
      text: t((row.outcome?.refundedSantim ?? 0) > 0 ? "cancelledChip" : "cancelledPlainChip"),
      tone: "bg-green-tint text-green-text",
    },
    noWinner: { text: t("noWinnerChip"), tone: "bg-line-soft text-text-2" },
    lost: { text: t("endedChip"), tone: "bg-line-soft text-text-2" },
    forfeited: { text: t("endedChip"), tone: "bg-line-soft text-text-2" },
  }[finished.kind];
  // The result line: every amount the row's (`spentSantim` includes the entry; `refundedSantim` what came back). The
  // owner's lines, approved 28 Nov 2026; still pending: a no-bids cancel's and a no-winner row's, so those show the
  // chip alone.
  const bids = row.mine.bidsUsed;
  const spent = etb(row.mine.spentSantim);
  const line =
    finished.kind === "won"
      ? t("wonLine", { bids, spent })
      : finished.kind === "forfeited"
        ? t("forfeitLine", { bids, spent })
        : finished.kind === "lost" && row.leaderHandle
          ? t("lostLine", { winner: row.leaderHandle, bids, spent })
          : // Only when money came back: never "came back: ETB 0" beside Cancelled (review M3).
            finished.kind === "cancelled" &&
              bids > 0 &&
              row.outcome &&
              row.outcome.refundedSantim > 0
            ? t("cancelledLine", { bids, refund: etb(row.outcome.refundedSantim) })
            : null;
  return (
    <article
      className="flex flex-col gap-s-4 rounded-lg bg-white p-s-5 shadow-card"
      aria-label={row.product.name}
    >
      <div className="flex gap-s-5">
        <Thumb url={row.product.imageSmall ?? row.product.image} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-s-2 gap-y-s-1">
            <span
              className={`inline-flex h-6 shrink-0 items-center rounded-pill px-s-3 text-micro font-bold whitespace-nowrap ${chip.tone}`}
            >
              {chip.text}
            </span>
            {/* The chip stays one line (its Amharic is long: review D1); a date with no room beside it goes under it,
                whole (nothing is cut off: F39). */}
            <span className="text-micro whitespace-nowrap text-text-3">{dateLine(at, now)}</span>
          </div>
          <p className="mt-s-1 truncate text-v2-body font-bold text-text">{row.product.name}</p>
          {line ? <p className="mt-0.5 text-caption text-text-3 tabular-nums">{line}</p> : null}
        </div>
      </div>
      {finished.kind === "won" ? (
        finished.claimed ? (
          <Button href={link("/claim/status")} Link={ShellLink} variant="quiet">
            {`${t("prizeStatus")} ›`}
          </Button>
        ) : (
          <Button href={link("/claim")} Link={ShellLink} icon={<TrophyIcon className="size-4" />}>
            {t("claim")}
          </Button>
        )
      ) : finished.kind === "cancelled" ? (
        <Button href="/me/transactions/?group=REFUND" Link={ShellLink} variant="quiet">
          {`${t("seeTx")} ›`}
        </Button>
      ) : (
        <Button href={link("/drop/result")} Link={ShellLink} variant="quiet">
          {`${t("seeResult")} ›`}
        </Button>
      )}
    </article>
  );
}

/** No drops: find one; while a drop is live and open, it with its own entry fee (the owner, 28 Nov 2026). */
function Empty({ live }: { live: Schemas["DropSummary"][] }) {
  const t = useT("myDrops");
  const open = live.find(
    (drop) =>
      (drop.status === "LIVE" || drop.status === "PAUSED") && drop.joinOpen && !drop.isRegistered,
  );
  return (
    <>
      <div className="mt-s-7 rounded-lg bg-white">
        <EmptyState
          title={t("emptyTitle")}
          body={t("emptyBody")}
          cta={
            <Button href="/drops/" Link={ShellLink}>
              {t("findDrop")}
            </Button>
          }
          secondary={
            PRACTICE_READY ? (
              <Button href="/practice/" Link={ShellLink} variant="link">
                {`${t("tryPractice")} ›`}
              </Button>
            ) : undefined
          }
        />
      </div>
      {open ? <LiveJoinRow drop={open} /> : null}
    </>
  );
}

function LiveJoinRow({ drop }: { drop: Schemas["DropSummary"] }) {
  const t = useT("myDrops");
  const etb = useFormatEtb();
  const number = useFormatNumber();
  // Joining closed or the drop ended while the page is open (the socket's word): the row goes at once and stays gone,
  // letting the drop go. No read here (F75b, the review's R5: never a REST read to confirm an end, the close's second
  // for every player); the list's next read takes it out.
  // A drop the cache says ended takes no slot either (review L6).
  const endedInCache = useEndedInCache(drop.id);
  const [closed, setClosed] = useState(false);
  const { ref, live, followed } = useFollowedDrop(drop.id, { ended: closed || endedInCache });
  if (
    !closed &&
    (endedInCache || (followed && (live.end !== null || live.lobby?.joinOpen === false)))
  )
    setClosed(true);
  const href = cardHref("/drop", drop, { sheet: "join" }) ?? "/drops/";
  if (closed) return null;
  return (
    <>
      <p className="mx-s-1 mt-s-7 mb-s-3 text-caption font-bold text-text-3">{t("liveNowJoin")}</p>
      <div ref={ref} className="flex flex-col gap-s-4 rounded-lg bg-white p-s-4 shadow-card">
        <div className="flex items-center gap-s-5">
          <Thumb url={drop.product.imageSmall ?? drop.product.image ?? null} size="md" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-v2-body font-bold text-text">
              {drop.product.name}
            </span>
            <span className="block text-caption font-bold text-red-text tabular-nums">
              {t("liveMeta", {
                clock: "{clock}",
                count: number(live.lobby?.registeredCount ?? drop.registeredCount),
              })
                .split("{clock}")
                .map((part, i) =>
                  i === 0 ? (
                    part
                  ) : (
                    <span key={i}>
                      <LiveClockText dropId={drop.id} live={live} followed={followed} />
                      {part}
                    </span>
                  ),
                )}
            </span>
          </span>
        </div>
        {/* Its own line, full width: the price never squeezes the name or the clock (review D1, the owner's price). */}
        <Button href={href as `/${string}`} Link={ShellLink}>
          {drop.entryFeeSantim === 0
            ? t("joinFree")
            : t("joinLive", { entry: etb(drop.entryFeeSantim) })}
        </Button>
      </div>
    </>
  );
}
