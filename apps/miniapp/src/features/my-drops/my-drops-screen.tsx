"use client";

// G2 My drops (`/me/drops`; F104: the owner's row 11 "Final · My drops" and "· empty (one screen)" at 360 px, and
// "Desktop · My drops" from 1024 px): every drop the player joined, from both tabs of `GET /me/drops` (my-drops-data.ts),
// on one scroll with no tabs: Live now (one card per LIVE or PAUSED drop, its clock and the server's numbers), Upcoming
// · entry paid, then Finished (one card per outcome with its next step). `?tab=finished` (Home's and Me's links) scrolls
// to Finished. Empty: Find a drop, and the open live drop with its own entry fee (the owner, 28 Nov 2026). From 1024 px
// the desktop board (desktop/, its own lazy chunk); below, this phone page with the flat bottom bar (Me current: the
// shell's NAV_ONLY). Nothing is optimistic (rule 2), every amount is the API's (rule 3), and the money lines still
// pending in money-copy.md (a no-bids cancel's line, a no-winner row's line) stay out (plan D3; the owner, 28 Nov 2026).
import type { ApiClient, Schemas } from "@drop/api";
import { useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import { ChevronRightIcon, States } from "@drop/ui";
import { BackBar, Button, EmptyState, Skeleton } from "@drop/ui/kit";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { GenericError } from "../../components/generic-error";
import { LazyBoundary } from "../../components/lazy-boundary";
import { api as appApi, session as appSession } from "../../lib/api";
import { BackLink } from "../../lib/back";
import type { Session } from "../../lib/session";
import { ROUTES } from "../../routes";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { ShellLink } from "../../shell/shell-link";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { cardHref } from "../drops/drop-card-action";
import { useEndedInCache } from "../drops/ended-drop";
import { LiveClockText, useFollowedDrop } from "../drops/live-clock";
import { LiveSlotsProvider } from "../drops/live-slots";
import { TicketIcon } from "../me/components/me-icons";
import { LazyDesktopMyDrops } from "./desktop/desktop-my-drops-lazy";
import { MyDropsSkeleton } from "./desktop/my-drops-skeleton";
import { useMyDropsPage, type More, type MyDropsState } from "./my-drops-data";
import {
  RowPhoto,
  TickGlyph,
  UpGlyph,
  useFinishedCard,
  useLiveActionLabel,
  useLiveCard,
  useLiveNumbers,
  useStartLine,
  joinedHref,
  type ChipTone,
} from "./parts";
import type { ReadAt } from "./use-overdue";

type Row = Schemas["MyDropRow"];

export interface MyDropsDeps {
  api?: ApiClient;
  session?: Session;
}

/** The practice link waits for the real practice screen (F35 gives `/practice` its `headingKey`), as Me's row. */
export const PRACTICE_READY = ROUTES.some(
  (route) => route.path === "/practice" && "headingKey" in route,
);

/** The Finished section's id: `?tab=finished` scrolls to it (both layouts). */
export const FINISHED_ID = "my-drops-finished";

/** The finished chips' colours (the boards' yellow, green and grey pills). */
export const CHIP_TONE: Record<ChipTone, string> = {
  won: "bg-yellow-tint text-yellow-text",
  refund: "bg-green-tint text-green-text",
  neutral: "bg-line-soft text-text-2",
};

/** The route: `?tab=finished` from the URL, read inside `<Suspense>` (static export). */
export function MyDropsRoute(deps: MyDropsDeps) {
  return (
    <Suspense fallback={<Loading />}>
      <FromUrl {...deps} />
    </Suspense>
  );
}

function FromUrl({ api = appApi, session = appSession }: MyDropsDeps) {
  const toFinished = useSearchParams().get("tab") === "finished";
  return <MyDropsScreen api={api} session={session} toFinished={toFinished} />;
}

/**
 * Scrolls the Finished section into view once, when it is first drawn and the link asked for it (`?tab=finished`).
 * Returns the ref for the section.
 */
export function useScrollToFinished(toFinished: boolean) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (toFinished) ref.current?.scrollIntoView?.({ block: "start" });
  }, [toFinished]);
  return ref;
}

/**
 * The page's layout (F100's way): from 1024 px the desktop board, its own chunk (this phone page if it can't load);
 * below, the phone page. The exported HTML and the first render are the phone's, hidden from 1024 px where the desktop
 * skeleton shows by CSS. The reads are held here, above the switch.
 */
function MyDropsScreen({
  api,
  session,
  toFinished,
}: {
  api: ApiClient;
  session: Session;
  toFinished: boolean;
}) {
  const state = useMyDropsPage({ api, session });
  const failed = useDesktopFailed();
  const desktop = useDesktopLayout();
  const desktopLoading = useDesktopLoading();
  return (
    <LiveSlotsProvider>
      {desktop ? (
        <LazyBoundary
          fallback={<Phone state={state} toFinished={toFinished} hidden={false} />}
          holding={<MyDropsSkeleton />}
          onFail={reportDesktopFailure}
        >
          <LazyDesktopMyDrops state={state} api={api} session={session} toFinished={toFinished} />
        </LazyBoundary>
      ) : (
        <>
          <Phone state={state} toFinished={toFinished} hidden={!failed} />
          {desktopLoading ? (
            <div className="hidden lg:block">
              <MyDropsSkeleton />
            </div>
          ) : null}
        </>
      )}
    </LiveSlotsProvider>
  );
}

/** Before the URL is read: the phone's skeleton, and from 1024 px the desktop's (F98: CSS, before the width is known). */
function Loading() {
  const desktopLoading = useDesktopLoading();
  const failed = useDesktopFailed();
  return (
    <>
      <PhoneFrame hidden={!failed}>
        <PhoneSkeleton />
      </PhoneFrame>
      {desktopLoading ? (
        <div className="hidden lg:block">
          <MyDropsSkeleton />
        </div>
      ) : null}
    </>
  );
}

/** The phone page around its body: the back bar (its h1) and the paper column; `hidden` from 1024 px. */
function PhoneFrame({ hidden, children }: { hidden: boolean; children: ReactNode }) {
  const t = useT("myDrops");
  return (
    <div data-my-drops-phone="" className={`flex flex-col bg-paper ${hidden ? "lg:hidden" : ""}`}>
      <BackBar title={t("title")} backTo="/me/" Link={BackLink} />
      <main className="flex flex-col px-page-x pb-s-10">{children}</main>
    </div>
  );
}

function Phone({
  state,
  toFinished,
  hidden,
}: {
  state: MyDropsState;
  toFinished: boolean;
  hidden: boolean;
}) {
  return (
    <PhoneFrame hidden={hidden}>
      <PhoneBody state={state} toFinished={toFinished} />
    </PhoneFrame>
  );
}

function PhoneBody({ state, toFinished }: { state: MyDropsState; toFinished: boolean }) {
  switch (state.kind) {
    case "loading":
      return <PhoneSkeleton />;
    case "failed":
      return state.offline ? (
        <States state="offline" onRetry={state.retry} retryBusy={state.busy} />
      ) : (
        <GenericError onRetry={state.retry} busy={state.busy} />
      );
    case "empty":
      return <Empty live={state.live} />;
    case "ready":
      return (
        <>
          {state.live.length > 0 ? (
            <Section title="liveH">
              {state.live.map((row) => (
                <li key={row.dropId}>
                  <LiveCard row={row} readAt={state.readAt.get(row.dropId) ?? null} />
                </li>
              ))}
            </Section>
          ) : null}
          {state.upcoming.length > 0 ? (
            <Section title="soonH">
              {state.upcoming.map((row) => (
                <li key={row.dropId}>
                  <UpcomingRow row={row} readAt={state.readAt.get(row.dropId) ?? null} />
                </li>
              ))}
            </Section>
          ) : null}
          <ShowMore more={state.activeMore} />
          {state.finished.length > 0 ? (
            <FinishedSection toFinished={toFinished}>
              {state.finished.map((row) => (
                <li key={row.dropId}>
                  <FinishedCard row={row} />
                </li>
              ))}
            </FinishedSection>
          ) : null}
          <ShowMore more={state.finishedMore} />
        </>
      );
  }
}

function Section({ title, children }: { title: "liveH" | "soonH"; children: ReactNode }) {
  const t = useT("myDrops");
  return (
    <section aria-label={t(title)} className="flex flex-col">
      <h2 className="mx-s-1 mt-s-7 mb-s-3 text-v2-body font-bold text-text-3">{t(title)}</h2>
      <ul className="flex flex-col gap-s-4">{children}</ul>
    </section>
  );
}

function FinishedSection({ toFinished, children }: { toFinished: boolean; children: ReactNode }) {
  const t = useT("myDrops");
  const ref = useScrollToFinished(toFinished);
  return (
    <section
      ref={ref}
      id={FINISHED_ID}
      aria-label={t("doneH")}
      className="flex scroll-mt-s-9 flex-col"
    >
      <h2 className="mx-s-1 mt-s-7 mb-s-3 text-v2-body font-bold text-text-3">{t("doneH")}</h2>
      <ul className="flex flex-col gap-s-4">{children}</ul>
    </section>
  );
}

/** A section's Show more: its tab's next page; a failed attempt says so and stays to try again (review Q2). */
export function ShowMore({ more, className = "mt-s-6" }: { more: More; className?: string }) {
  const t = useT("myDrops");
  const common = useT("common");
  if (!more.has) return null;
  return (
    <div className={`flex flex-col gap-s-3 ${className}`}>
      {more.failed ? (
        <p role="alert" className="text-center text-caption font-semibold text-red-text">
          {common("errorTitle")}
        </p>
      ) : null}
      <Button variant="quiet" onClick={more.load} loading={more.loading}>
        {t("more")}
      </Button>
    </div>
  );
}

function PhoneSkeleton() {
  return (
    <div aria-busy="true" className="mt-s-7 flex flex-col gap-s-5">
      <Skeleton variant="card" />
      <Skeleton variant="card" />
    </div>
  );
}

function Thumb({
  product,
  size,
}: {
  product: { imageSmall?: string | null; image?: string | null };
  size: "md" | "lg";
}) {
  return (
    <div
      className={`${size === "lg" ? "size-16" : "size-14"} shrink-0 overflow-hidden rounded-box bg-stage`}
    >
      <RowPhoto product={product} className="size-full object-contain" />
    </div>
  );
}

/** The red LIVE chip with its blinking dot (still under reduced motion). */
export function LiveChip({ className = "" }: { className?: string }) {
  const common = useT("common");
  return (
    <span
      className={`inline-flex h-7 items-center gap-s-1 rounded-pill bg-red px-s-3 text-caption font-bold whitespace-nowrap text-white ${className}`}
    >
      <span
        aria-hidden="true"
        className="size-1.5 rounded-full bg-white motion-safe:animate-pulse"
      />
      {common("statusLive")}
    </span>
  );
}

/** A Live now card (the board's first card): photo, LIVE and the clock, the state line, the numbers, the button. */
function LiveCard({ row, readAt }: { row: Row; readAt: ReadAt | null }) {
  const t = useT("myDrops");
  // Destructured: the hook's object holds the card's ref (react-hooks/refs).
  const { ref, live, followed, mine, outbidBy, resultComing, action } = useLiveCard(row, readAt);
  const numbers = useLiveNumbers(mine);
  const label = useLiveActionLabel();
  return (
    <article
      ref={ref}
      data-live-card=""
      className="flex flex-col gap-s-4 rounded-lg bg-white p-s-5 shadow-card"
      aria-label={row.product.name}
    >
      <div className="flex gap-s-5">
        <Thumb product={row.product} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-s-2">
            <LiveChip />
            <span className="inline-flex h-7 items-center rounded-pill bg-paper px-s-4 text-v2-body font-extrabold text-text tabular-nums inset-shadow-ring-1">
              <LiveClockText dropId={row.dropId} live={live} followed={followed} />
            </span>
          </div>
          <p className="mt-s-1 truncate text-v2-body font-bold text-text">{row.product.name}</p>
          {resultComing ? (
            <p className="mt-0.5 text-caption font-bold text-text-2">{t("resultComing")}</p>
          ) : outbidBy ? (
            <p className="mt-0.5 flex items-center gap-s-1 text-caption font-bold text-amber-text">
              <UpGlyph className="size-3.5 shrink-0" />
              {t("outbid", { handle: outbidBy })}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex justify-between gap-s-3 text-caption text-text-3 tabular-nums">
        <span>{numbers.used}</span>
        <span>{numbers.spent}</span>
      </div>
      <Button
        href={action.href}
        Link={ShellLink}
        variant={action.kind === "result" ? "quiet" : "primary"}
      >
        {label(action)}
      </Button>
    </article>
  );
}

/** The ✓ Entry paid chip (no Reminder on: the contract has no per-drop reminder, the owner's bell call). */
export function PaidChip({ className = "" }: { className?: string }) {
  const t = useT("myDrops");
  return (
    <span
      className={`inline-flex h-6 items-center gap-s-1 rounded-pill bg-green-tint px-s-3 text-micro font-bold whitespace-nowrap text-green-text ${className}`}
    >
      <TickGlyph className="size-3" />
      {t("paid")}
    </span>
  );
}

/** An upcoming or moved row: the waiting room ("you're in"). The start line on the server's clock. */
function UpcomingRow({ row, readAt }: { row: Row; readAt: ReadAt | null }) {
  const start = useStartLine(row, readAt);
  return (
    <ShellLink
      href={joinedHref(row)}
      data-upcoming=""
      className="flex min-h-21 items-center gap-s-5 rounded-lg bg-white p-s-5 text-text shadow-card focus-ring"
    >
      <Thumb product={row.product} size="lg" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-v2-body font-bold">{row.product.name}</span>
        <span
          className={`block text-caption tabular-nums ${start.moved ? "font-semibold text-amber-text" : "text-text-2"}`}
        >
          {start.text}
        </span>
        <PaidChip className="mt-s-2" />
      </span>
      <ChevronRightIcon aria-hidden="true" className="size-4.5 shrink-0 text-muted" />
    </ShellLink>
  );
}

/** The soft button (the boards' paper pill): See the result, See it in transactions, Prize status. */
const SOFT =
  "flex min-h-btn-h-2 w-full items-center justify-center rounded-box bg-paper px-s-7 text-body-s font-bold text-text focus-ring active:bg-line-soft";

function FinishedCard({ row }: { row: Row }) {
  const card = useFinishedCard(row);
  const { action } = card;
  return (
    <article
      data-finished-card=""
      className="flex flex-col gap-s-4 rounded-lg bg-white p-s-5 shadow-card"
      aria-label={row.product.name}
    >
      <div className="flex gap-s-5">
        <Thumb product={row.product} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-s-2 gap-y-s-1">
            <span
              className={`inline-flex h-6 shrink-0 items-center rounded-pill px-s-3 text-micro font-bold whitespace-nowrap ${CHIP_TONE[card.chip.tone]}`}
            >
              {card.chip.text}
            </span>
            {/* The chip stays one line (its Amharic is long: review D1); a date with no room beside it goes under it,
                whole (nothing is cut off: F39). */}
            <span className="text-micro whitespace-nowrap text-text-3">{card.when}</span>
          </div>
          <p className="mt-s-1 truncate text-v2-body font-bold text-text">{row.product.name}</p>
          {card.line ? (
            <p className="mt-0.5 text-caption text-text-3 tabular-nums">{card.line}</p>
          ) : null}
        </div>
      </div>
      {action.kind === "claim" ? (
        // Dark ink, not mint: Bid back stays the page's one strong button (AC4).
        <Button href={action.href} Link={ShellLink} variant="strong">
          {action.label}
        </Button>
      ) : (
        <ShellLink href={action.href} className={SOFT}>
          {action.label}
        </ShellLink>
      )}
    </article>
  );
}

/** No drops: find one; while a drop is live and open, it with its own entry fee (the owner, 28 Nov 2026). */
function Empty({ live }: { live: Schemas["DropSummary"][] }) {
  return (
    <>
      <EmptyCard className="mt-s-7" />
      <LiveJoin live={live} />
    </>
  );
}

/** The board's empty card: the ticket, "No drops yet", its line, mint Find a drop and the practice link. */
export function EmptyCard({ className = "" }: { className?: string }) {
  const t = useT("myDrops");
  return (
    <div data-empty="" className={`rounded-lg bg-white shadow-card ${className}`}>
      <EmptyState
        icon={<TicketIcon />}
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
              {t("tryPractice")}
            </Button>
          ) : undefined
        }
      />
    </div>
  );
}

/** The open live drop the user isn't in, if any (both layouts). */
export function LiveJoin({ live }: { live: Schemas["DropSummary"][] }) {
  const open = live.find(
    (drop) =>
      (drop.status === "LIVE" || drop.status === "PAUSED") && drop.joinOpen && !drop.isRegistered,
  );
  return open ? <LiveJoinRow drop={open} /> : null;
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
          <Thumb product={drop.product} size="md" />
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
