"use client";

// The Winner page (F103; the owner's boards "Final · Winner detail" signed in and guest at 360 px, "Desktop · Winner
// detail" signed in and guest at 1440 px): the public result of one finished drop, for everyone. Who won (the handle, the
// mask only when sent), what they spent (the server's figure), how it ended (the silence before 0:00), every bid newest
// first with the end row on top, the fairness checks and more winners. `/winner/?code=` (static export: read with
// `useSearchParams` inside `<Suspense>`). From 1024 px the desktop board (desktop/, its own lazy chunk); below, this
// phone page in the column, with the BottomNav (Winners current: the shell's NAV_ONLY). No Clock column until request
// 029 is synced (F103b).
import { type ApiClient, type Schemas } from "@drop/api";
import { useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import { CheckIcon, ShareIcon, States, noBreak } from "@drop/ui";
import {
  Avatar,
  BackBar,
  Button,
  EmptyState,
  MaskedPhone,
  Photo,
  SearchIcon,
  avatarColour,
  avatarInitial,
  safePhoto,
} from "@drop/ui/kit";
import { Suspense, memo, type ReactNode } from "react";
import { DropLookupError } from "../../components/drop-lookup-error";
import { GenericError } from "../../components/generic-error";
import { LazyBoundary } from "../../components/lazy-boundary";
import { api as appApi } from "../../lib/api";
import { BackLink } from "../../lib/back";
import { resultHref } from "../../lib/result-href";
import { useDropId } from "../../lib/use-drop-id";
import { reportDesktopFailure, useDesktopFailed } from "../../shell/desktop-pages";
import { ShellLink } from "../../shell/shell-link";
import { useDesktopLayout, useDesktopLoading } from "../../shell/use-desktop";
import { logHasClocks } from "./bid-clock";
import { LazyDesktopWinner } from "./desktop/desktop-winner-lazy";
import { WinnerSkeleton } from "./desktop/winner-skeleton";
import {
  BidClock,
  CrownGlyph,
  LogError,
  LogMore,
  TrophyGlyph,
  pageState,
  useChecks,
  useEndedLine,
  useShare,
  useShownRows,
  useSpentNote,
  useTiles,
  useWinnerPage,
  type PageState,
  type WinnerPage,
} from "./parts";
import styles from "./winner.module.css";
import { moreWinners, rowFee, silenceSeconds, type WinnerView } from "./winner-view";

export interface WinnerDeps {
  api?: ApiClient;
}

type Ready = Extract<PageState, { kind: "ready" }>;

/** `/winner?code=` (an old `?id=` sent on to it by `useDropId`). */
export function WinnerRoute(deps: WinnerDeps) {
  return (
    <Suspense fallback={<Loading />}>
      <WinnerFromUrl {...deps} />
    </Suspense>
  );
}

function WinnerFromUrl({ api = appApi }: WinnerDeps) {
  const drop = useDropId(api);
  if (drop.kind === "resolving") return <Loading />;
  if (drop.kind === "error") {
    return (
      <PhoneShell api={api} code={null}>
        <DropLookupError drop={drop} />
      </PhoneShell>
    );
  }
  if (drop.kind !== "id") {
    return (
      <PhoneShell api={api} code={null}>
        <NotFound />
      </PhoneShell>
    );
  }
  return <WinnerScreen key={drop.id} dropId={drop.id} code={drop.code} api={api} />;
}

/**
 * Before the drop is known: the phone's skeleton, and from 1024 px the desktop's (CSS, before the width is known: F98's
 * rule, desktop-shaped from the first paint).
 */
function Loading() {
  const desktopLoading = useDesktopLoading();
  const failed = useDesktopFailed();
  return (
    <>
      <main className={`${styles.phone} ${failed ? "" : "lg:hidden"}`}>
        <PhoneBar />
        <div className={styles.body}>
          <PhoneSkeleton />
        </div>
      </main>
      {desktopLoading ? (
        <div className="hidden lg:block">
          <WinnerSkeleton />
        </div>
      ) : null}
    </>
  );
}

/**
 * The page's layout (F100's way): from 1024 px the desktop board, its own chunk (this phone page if it can't load);
 * below, the phone page. The exported HTML and the first render are the phone's, hidden from 1024 px where the desktop
 * skeleton shows by CSS. The reads are held here, above the switch.
 */
function WinnerScreen({
  dropId,
  code,
  api,
}: {
  dropId: string;
  code: string | null;
  api: ApiClient;
}) {
  const page = useWinnerPage(api, dropId, code);
  const failed = useDesktopFailed();
  const desktop = useDesktopLayout();
  const desktopLoading = useDesktopLoading();
  if (desktop) {
    return (
      <LazyBoundary
        fallback={<WinnerPhone page={page} api={api} hidden={false} />}
        holding={<WinnerSkeleton />}
        onFail={reportDesktopFailure}
      >
        <LazyDesktopWinner page={page} api={api} />
      </LazyBoundary>
    );
  }
  return (
    <>
      <WinnerPhone page={page} api={api} hidden={!failed} />
      {desktopLoading ? (
        <div className="hidden lg:block">
          <WinnerSkeleton />
        </div>
      ) : null}
    </>
  );
}

/** The phone header (the boards' 56 px): back → Winners, "Winner" (the page's h1), Copy link when there is one. */
function PhoneBar({ onShare }: { onShare?: (() => void) | null }) {
  const t = useT("winner");
  return (
    <BackBar
      title={t("title")}
      backTo="/winners/"
      Link={BackLink}
      right={
        onShare ? (
          <button
            type="button"
            data-share=""
            aria-label={t("share")}
            onClick={onShare}
            className={`${styles.iconButton} focus-ring`}
          >
            <ShareIcon />
          </button>
        ) : undefined
      }
    />
  );
}

function PhoneShell({
  api,
  code,
  hidden = false,
  children,
}: {
  api: ApiClient;
  code: string | null;
  hidden?: boolean;
  children: ReactNode;
}) {
  const share = useShare(api, code);
  return (
    <main data-winner-phone="" className={`${styles.phone} ${hidden ? "lg:hidden" : ""}`}>
      <PhoneBar onShare={share} />
      <div className={styles.body}>{children}</div>
    </main>
  );
}

function NotFound() {
  const t = useT();
  return (
    <EmptyState
      icon={<SearchIcon />}
      title={t("detail.notFound")}
      cta={
        <Button href="/drops/" Link={ShellLink}>
          {t("states.nextDrops")}
        </Button>
      }
    />
  );
}

/** The phone page (the boards at 360 px); `hidden` from 1024 px, where the desktop page shows. */
function WinnerPhone({ page, api, hidden }: { page: WinnerPage; api: ApiClient; hidden: boolean }) {
  const state = pageState(page);
  return (
    <PhoneShell api={api} code={page.drop.data?.code ?? page.code} hidden={hidden}>
      <PhoneBody page={page} state={state} />
    </PhoneShell>
  );
}

function PhoneBody({ page, state }: { page: WinnerPage; state: PageState }) {
  if (state.kind === "loading") return <PhoneSkeleton />;
  if (state.kind === "notFound") return <NotFound />;
  if (state.kind === "failed") {
    return state.offline ? (
      <States state="offline" onRetry={state.retry} retryBusy={state.busy} />
    ) : (
      <GenericError onRetry={state.retry} busy={state.busy} />
    );
  }
  const { drop, result, view } = state;
  return (
    <>
      <PrizeCard drop={drop} result={result} view={view} />
      {result === null || view.kind === "pending" ? (
        <PendingCard scheduled={view.kind === "pending" && view.scheduled} />
      ) : (
        <>
          <Outcome state={state} result={result} />
          {result.totalBids > 0 ? (
            <LogCard page={page} drop={drop} result={result} view={view} />
          ) : null}
          <Checks result={result} />
        </>
      )}
      <MoreWinners page={page} />
    </>
  );
}

/** The prize (the boards' first card): the photo with the Delivered chip only when delivered, the name, the ended line. */
function PrizeCard({
  drop,
  result,
  view,
}: {
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"] | null;
  view: WinnerView;
}) {
  const t = useT("winner");
  const ended = useEndedLine();
  const photo = safePhoto(drop.product.imageMedium ?? drop.product.image);
  const endedAt = result?.endedAt ?? result?.closedAt ?? null;
  return (
    <section data-prize="" className={`${styles.card} ${styles.prize}`}>
      <div className={styles.stage}>
        {photo ? <Photo src={photo} alt="" className={styles.photo} /> : null}
        {view.kind === "won" && view.delivery === "delivered" ? (
          <span data-delivered="" className={styles.chip}>
            {t("delivered")}
          </span>
        ) : null}
      </div>
      <div className={styles.prizeText}>
        <h2 className={styles.prizeName}>{drop.product.name}</h2>
        {endedAt ? (
          <p data-ended="" className={styles.ended}>
            {ended(endedAt)}
          </p>
        ) : null}
      </div>
    </section>
  );
}

/** Not over or not settled (409): the existing "isn't in yet" lines (plan D3), and Find your next drop. */
function PendingCard({ scheduled }: { scheduled: boolean }) {
  const t = useT();
  return (
    <section data-pending="" className={`${styles.card} ${styles.outcome}`}>
      <h2 className={styles.outcomeTitle}>{t("result.pendingTitle")}</h2>
      <p className={styles.outcomeBody}>
        {scheduled ? t("result.pendingScheduled") : t("result.pendingLive")}
      </p>
      <FindButton />
    </section>
  );
}

function FindButton() {
  const t = useT("winner");
  return (
    <Button href="/drops/" Link={ShellLink}>
      {t("find")}
    </Button>
  );
}

function Outcome({ state, result }: { state: Ready; result: Schemas["DropResult"] }) {
  const t = useT();
  const { view, drop } = state;
  if (view.kind === "won") return <WinnerCard drop={drop} result={result} view={view} />;
  return (
    <section
      data-outcome={view.kind === "cancelled" ? "cancelled" : "no-winner"}
      className={`${styles.card} ${styles.outcome}`}
    >
      <h2 className={styles.outcomeTitle}>
        {view.kind === "cancelled" ? t("winner.cancelled") : t("resultStates.noTitle")}
      </h2>
      {view.kind === "cancelled" && view.reason ? (
        <p className={styles.outcomeBody}>{view.reason}</p>
      ) : null}
      <FindButton />
    </section>
  );
}

/** The winner (the boards' second card). */
function WinnerCard({
  drop,
  result,
  view,
}: {
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
  view: Extract<WinnerView, { kind: "won" }>;
}) {
  const t = useT("winner");
  const spentNote = useSpentNote()(drop, result);
  const tiles = useTiles(drop, result);
  const handle = result.winnerHandle ?? "";
  return (
    <section data-winner-card="" className={`${styles.card} ${styles.winner}`}>
      <span className={styles.tag}>
        <TrophyGlyph className={styles.tagIcon} />
        {t("tag")}
      </span>
      <div className={styles.who}>
        <span aria-hidden="true" className={`${styles.avatar} ${avatarColour(handle)}`}>
          {avatarInitial(handle)}
        </span>
        <span className={styles.whoText}>
          <h2 className={styles.handle}>{handle}</h2>
          <span className={styles.whoLine}>
            <MaskedPhone phoneMask={result.winnerPhoneMask} className="inline" /> ·{" "}
            {t("wonProduct", { product: drop.product.name })}
          </span>
        </span>
      </div>
      <ul className={`${styles.tiles} ${tiles.length % 2 === 1 ? styles.tilesOdd : ""}`}>
        {tiles.map((tile) => (
          <li
            key={tile.key}
            data-tile={tile.key}
            className={`${styles.tile} ${tile.gold ? styles.tileGold : ""}`}
          >
            <span className={styles.tileLabel}>{tile.label}</span>
            <b className={styles.tileValue}>{tile.value}</b>
          </li>
        ))}
      </ul>
      {spentNote ? (
        <p data-spent-note="" className={styles.spentNote}>
          {spentNote}
        </p>
      ) : null}
      <h3 className={styles.stepsTitle}>{t("stepsT")}</h3>
      <ol data-steps="" className={styles.steps}>
        <li className={styles.step}>
          <span className={`${styles.dot} ${styles.dotDone}`}>
            <CheckIcon />
          </span>
          <span className={styles.stepLabel}>{t("stepWon")}</span>
        </li>
        {view.delivery ? (
          <li data-delivery={view.delivery} className={styles.step}>
            {view.delivery === "delivered" ? (
              <span className={`${styles.dot} ${styles.dotDone}`}>
                <CheckIcon />
              </span>
            ) : (
              <span aria-hidden="true" className={`${styles.dot} ${styles.dotNext}`}>
                2
              </span>
            )}
            <span className={styles.stepLabel}>{t("stepDelivery")}</span>
            <span className={styles.stepValue}>
              {view.delivery === "delivered" ? t("delivered") : t("onItsWay")}
            </span>
          </li>
        ) : null}
      </ol>
      <div className={styles.find}>
        <FindButton />
      </div>
    </section>
  );
}

/** The bid log (the boards' third card): how it was won, the end row on top, the rows newest first, Show all. */
function LogCard({
  page,
  drop,
  result,
  view,
}: {
  page: WinnerPage;
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
  view: WinnerView;
}) {
  const t = useT();
  const { rows, all, showAll } = useShownRows(page);
  const { log } = page;
  const won = view.kind === "won" && result.winningBid !== null;
  const handle = result.winnerHandle ?? "";
  const seconds = silenceSeconds(result.closedAt, result.winningBid?.acceptedAt);
  // Each row's clock under its fee (F100b), unless the server is older than 0.13.47 (no members: plan D3).
  // While the first page loads the column is drawn (no shift when 0.13.47's rows land).
  const clocks = !page.log.data || logHasClocks(rows);
  return (
    <section aria-labelledby="winner-log" data-log="" className={`${styles.card} ${styles.log}`}>
      <h2 id="winner-log" className={styles.logTitle}>
        {t("winner.logT")}
      </h2>
      <p className={styles.logSub}>{t("winner.logSub")}</p>
      {won && seconds !== null ? (
        <p data-how-won="" className={styles.howWon}>
          {t("result.howText", { seconds, handle })}
        </p>
      ) : null}
      {log.isError && !log.data ? (
        <div className={styles.logState}>
          <LogError page={page} />
        </div>
      ) : (
        <ol data-rows="" className={styles.rows}>
          {won ? (
            <li data-end-row="" className={styles.endRow}>
              <TrophyGlyph className={styles.endIcon} />
              {t("winner.endRow", { handle })}
            </li>
          ) : null}
          {log.data
            ? rows.map((bid) => (
                <PhoneRow
                  key={bid.seq}
                  bid={bid}
                  fee={rowFee(bid.bidNumber, drop.ladderSantim)}
                  winner={won && bid.handle === handle}
                  clocks={clocks}
                />
              ))
            : [0, 1, 2].map((n) => (
                <li key={n} aria-hidden="true" className={styles.rowSkeleton} />
              ))}
        </ol>
      )}
      <LogMore
        page={page}
        total={result.totalBids}
        all={all}
        onShowAll={showAll}
        failedClassName={styles.moreFailed}
      />
    </section>
  );
}

/**
 * A bid (the boards' row): the avatar, the handle, the time and the mask if sent; the fee, and under it the bid's clock
 * (request 029: "0:03 → 0:10", red at 0:01 or less, "—" when the server can't say) when the log carries clocks.
 */
const PhoneRow = memo(function PhoneRow({
  bid,
  fee,
  winner,
  clocks,
}: {
  bid: Schemas["PublicBid"];
  fee: number | undefined;
  winner: boolean;
  clocks: boolean;
}) {
  const etb = useFormatEtb();
  const formatDate = useFormatDate();
  return (
    <li
      data-seq={bid.seq}
      data-winner-row={winner ? "" : undefined}
      className={`${styles.row} ${winner ? styles.rowWinner : ""}`}
    >
      <Avatar nickname={bid.handle} size="sm" />
      <span className={styles.rowMain}>
        <b className={styles.rowHandle}>{bid.handle}</b>
        <span className={styles.rowMeta}>
          {formatDate(bid.acceptedAt, "time")}
          {bid.phoneMask ? (
            <>
              {" · "}
              <MaskedPhone phoneMask={bid.phoneMask} className="inline" />
            </>
          ) : null}
        </span>
      </span>
      {clocks ? (
        <span className={styles.rowEnd}>
          <b className={styles.rowFee}>{fee === undefined ? "—" : noBreak(etb(fee))}</b>
          <BidClock bid={bid} className={styles.rowClock} redClassName={styles.clockRed} />
        </span>
      ) : (
        <b className={styles.rowFee}>{fee === undefined ? "—" : noBreak(etb(fee))}</b>
      )}
    </li>
  );
});

function Checks({ result }: { result: Schemas["DropResult"] }) {
  const t = useT("winner");
  const checks = useChecks(result);
  return (
    <section
      aria-labelledby="winner-checks"
      data-checks=""
      className={`${styles.card} ${styles.checks}`}
    >
      <h2 id="winner-checks" className={styles.checksTitle}>
        {t("checksT")}
      </h2>
      <ul className={styles.checkList}>
        {checks.map((check) => (
          <li key={check} className={styles.check}>
            <span className={styles.checkIcon}>
              <CheckIcon />
            </span>
            {check}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** More winners: 3 rows + "All ›", each opening its own Winner page; nothing while the list is empty or unread. */
function MoreWinners({ page }: { page: WinnerPage }) {
  const t = useT("winner");
  const result = useT("result");
  const etb = useFormatEtb();
  const others = moreWinners(page.winners.data?.items, page.dropId);
  if (others.length === 0) return null;
  return (
    <section aria-labelledby="winner-more" data-more="" className={styles.more}>
      <div className={styles.moreHead}>
        <h2 id="winner-more" className={styles.moreTitle}>
          {t("moreT")}
        </h2>
        <ShellLink href="/winners/" className={`${styles.moreAll} focus-ring`}>
          {t("all")}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      </div>
      <ul className={`${styles.card} ${styles.moreList}`}>
        {others.map((winner) => {
          const photo = safePhoto(winner.imageSmall ?? winner.image);
          return (
            <li key={winner.dropId}>
              <ShellLink
                href={resultHref(winner) ?? "/winners/"}
                data-more-winner=""
                className={`${styles.moreRow} focus-ring`}
              >
                <span className={styles.morePic}>
                  {photo ? (
                    <Photo src={photo} alt="" loading="lazy" className={styles.morePhoto} />
                  ) : null}
                </span>
                <span className={styles.moreText}>
                  <b className={styles.moreName}>{winner.productName}</b>
                  <span className={styles.moreHandle}>{winner.winnerHandle}</span>
                </span>
                <span className={styles.spentChip}>
                  <CrownGlyph className={styles.chipIcon} />
                  <span className="sr-only">{result("wonFor")} </span>
                  {noBreak(etb(winner.winnerSpentSantim))}
                </span>
              </ShellLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function PhoneSkeleton() {
  return (
    <div aria-busy="true" data-winner-loading="" className={styles.skeleton}>
      <div className={`${styles.card} ${styles.prize}`}>
        <span className={`${styles.stage} ${styles.shape}`} />
        <span className={`${styles.shape} ${styles.lineL}`} />
        <span className={`${styles.shape} ${styles.lineS}`} />
      </div>
      <div className={`${styles.card} ${styles.winner}`}>
        <span className={`${styles.shape} ${styles.lineS}`} />
        <span className={`${styles.shape} ${styles.block}`} />
      </div>
      <div className={`${styles.card} ${styles.log}`}>
        <span className={`${styles.shape} ${styles.lineL}`} />
        <span className={`${styles.shape} ${styles.block}`} />
      </div>
    </div>
  );
}
