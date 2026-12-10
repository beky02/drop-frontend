"use client";

// The Winner page on desktop (F103; the owner's boards "Desktop · Winner detail (result + bid log)" and "· guest",
// 1440 px; from 1024 px), in the shell's desktop chrome (the top bar above, Winners its section; the footer under it):
// - the breadcrumb "Winners › <prize>" and the page's h1 for screen readers ("Winner", the phone's title);
// - the prize panel (the photo, the Delivered chip only when delivered, the name, the ended line) beside the winner
//   panel (the WINNER chip, the avatar, the handle, the mask only when sent, the 4 tiles, the entry + bids line, Getting
//   the prize with no dates, Find your next drop and Share), or the cancelled / no-winner / pending card in its place;
// - the bid log as a table (# · Server time to the ms · Player · Bid · Clock, the last from 0.13.47: F100b), the end
//   row always on top, Show all, Download CSV (the public log.csv); the fairness checks beside it;
// - More winners: 3 cards and "All winners ›".
// The reads are WinnerScreen's (parts.tsx `useWinnerPage`, above the layout switch), handed in.
import { normalizeDropCode, readLogCsv, type ApiClient, type Schemas } from "@drop/api";
import { useFormatEtb, useFormatNumber, useT } from "@drop/i18n";
import { CheckIcon, ShareIcon, States, noBreak } from "@drop/ui";
import {
  Avatar,
  Button,
  EmptyState,
  MaskedPhone,
  Photo,
  SearchIcon,
  avatarColour,
  avatarInitial,
  safePhoto,
} from "@drop/ui/kit";
import { memo, useState } from "react";
import { GenericError } from "../../../components/generic-error";
import { resultHref } from "../../../lib/result-href";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { ShellLink } from "../../../shell/shell-link";
import { useToasts } from "../../../state/toasts";
import { DeliveredPill } from "../../winners/delivered-pill";
import {
  BidClock,
  CrownGlyph,
  LogError,
  LogMore,
  TrophyGlyph,
  pageState,
  useChecks,
  useEndedLine,
  useMsTime,
  useShare,
  useShownRows,
  useSpentNote,
  useTiles,
  type PageState,
  type WinnerPage,
} from "../parts";
import { logHasClocks } from "../bid-clock";
import { moreWinners, rowFee, silenceSeconds, type WinnerView } from "../winner-view";
import styles from "./desktop.module.css";
import { WINNER_MID, WINNER_PAGE, WINNER_TOP, WinnerPanelsSkeleton } from "./winner-skeleton";

type Ready = Extract<PageState, { kind: "ready" }>;

export function DesktopWinner({ page, api }: { page: WinnerPage; api: ApiClient }) {
  const t = useT("winner");
  const common = useT("common");
  const state = pageState(page);
  const product = state.kind === "ready" ? state.drop.product.name : null;
  return (
    <main data-desktop-winner="" className={`${WINNER_PAGE} ${styles.root}`}>
      <div className={WRAP}>
        <h1 className="sr-only">{t("title")}</h1>
        <p className={styles.crumb}>
          <ShellLink href="/winners/" className={`${styles.crumbLink} focus-ring`}>
            {common("navWinners")}
          </ShellLink>
          {product ? (
            <>
              {" "}
              <span aria-hidden="true">›</span> {product}
            </>
          ) : null}
        </p>
        <Body page={page} state={state} api={api} />
        <MoreWinners page={page} />
      </div>
    </main>
  );
}

function Body({ page, state, api }: { page: WinnerPage; state: PageState; api: ApiClient }) {
  const t = useT();
  if (state.kind === "loading") return <WinnerPanelsSkeleton />;
  if (state.kind === "notFound") {
    return (
      <div className={styles.state}>
        <EmptyState
          icon={<SearchIcon />}
          title={t("detail.notFound")}
          cta={
            <Button href="/drops/" Link={ShellLink}>
              {t("states.nextDrops")}
            </Button>
          }
        />
      </div>
    );
  }
  if (state.kind === "failed") {
    return (
      <div className={styles.state}>
        {state.offline ? (
          <States state="offline" onRetry={state.retry} retryBusy={state.busy} />
        ) : (
          <GenericError onRetry={state.retry} busy={state.busy} />
        )}
      </div>
    );
  }
  const { drop, result, view } = state;
  return (
    <>
      <div className={WINNER_TOP}>
        <PrizePanel drop={drop} result={result} view={view} />
        <Outcome state={state} page={page} api={api} />
      </div>
      {result !== null && view.kind !== "pending" ? (
        <div className={WINNER_MID}>
          {result.totalBids > 0 ? (
            <LogPanel page={page} drop={drop} result={result} view={view} api={api} />
          ) : (
            <span />
          )}
          <Checks result={result} />
        </div>
      ) : null}
    </>
  );
}

function PrizePanel({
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

function FindButton() {
  const t = useT("winner");
  return (
    <Button href="/drops/" Link={ShellLink} className={styles.find}>
      {t("find")}
    </Button>
  );
}

/** Share beside Find your next drop (the board's 160 px quiet button), when there is a link. */
function ShareButton({ api, code }: { api: ApiClient; code: string | null }) {
  const t = useT("winner");
  const share = useShare(api, code);
  if (!share) return null;
  return (
    <Button variant="quiet" onClick={share} className={styles.share}>
      <span className={styles.shareIcon}>
        <ShareIcon />
      </span>
      {t("share")}
    </Button>
  );
}

function Actions({ api, code }: { api: ApiClient; code: string | null }) {
  return (
    <div data-actions="" className={styles.actions}>
      <FindButton />
      <ShareButton api={api} code={code} />
    </div>
  );
}

function Outcome({ state, page, api }: { state: Ready; page: WinnerPage; api: ApiClient }) {
  const t = useT();
  const { drop, result, view } = state;
  const code = drop.code ?? page.code;
  if (result !== null && view.kind === "won") {
    return <WinnerPanel drop={drop} result={result} view={view} api={api} code={code} />;
  }
  const kind =
    view.kind === "pending" ? "pending" : view.kind === "cancelled" ? "cancelled" : "no-winner";
  return (
    <section
      data-outcome={kind === "pending" ? undefined : kind}
      data-pending={kind === "pending" ? "" : undefined}
      className={`${styles.card} ${styles.panel} ${styles.outcome}`}
    >
      <h2 className={styles.outcomeTitle}>
        {view.kind === "pending"
          ? t("result.pendingTitle")
          : view.kind === "cancelled"
            ? t("winner.cancelled")
            : t("resultStates.noTitle")}
      </h2>
      {view.kind === "pending" ? (
        <p className={styles.outcomeBody}>
          {view.scheduled ? t("result.pendingScheduled") : t("result.pendingLive")}
        </p>
      ) : view.kind === "cancelled" && view.reason ? (
        <p className={styles.outcomeBody}>{view.reason}</p>
      ) : null}
      <Actions api={api} code={code} />
    </section>
  );
}

function WinnerPanel({
  drop,
  result,
  view,
  api,
  code,
}: {
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
  view: Extract<WinnerView, { kind: "won" }>;
  api: ApiClient;
  code: string | null;
}) {
  const t = useT("winner");
  const spentNote = useSpentNote()(drop, result);
  const tiles = useTiles(drop, result);
  const handle = result.winnerHandle ?? "";
  return (
    <section data-winner-card="" className={`${styles.card} ${styles.panel}`}>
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
      <ul className={styles.tiles}>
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
          <b className={styles.stepLabel}>{t("stepWon")}</b>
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
            <span>
              <b className={styles.stepLabel}>{t("stepDelivery")}</b>
              <span className={styles.stepValue}>
                {view.delivery === "delivered" ? t("delivered") : t("onItsWay")}
              </span>
            </span>
          </li>
        ) : null}
      </ol>
      <Actions api={api} code={code} />
    </section>
  );
}

/**
 * Download CSV (plan D7): the public log.csv read through the API client (the mock build's MSW serves it; a plain link
 * would bypass it), saved as `<code>-bid-log.csv`; a failed read says so in a toast.
 */
function useCsv(api: ApiClient, dropId: string, code: string | null) {
  const common = useT("common");
  const push = useToasts((state) => state.push);
  const [busy, setBusy] = useState(false);
  const download = () => {
    if (busy) return;
    setBusy(true);
    readLogCsv(api, dropId)
      .then((text) => saveFile(text, `${code ?? "drop"}-bid-log.csv`))
      .catch(() => push({ title: common("errorBody"), tone: "error" }))
      .finally(() => setBusy(false));
  };
  return { busy, download };
}

function saveFile(text: string, name: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // After the browser has taken the file (a revoke in the same task can cancel it in some browsers).
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function LogPanel({
  page,
  drop,
  result,
  view,
  api,
}: {
  page: WinnerPage;
  drop: Schemas["DropDetail"];
  result: Schemas["DropResult"];
  view: WinnerView;
  api: ApiClient;
}) {
  const t = useT();
  const num = useFormatNumber();
  const { rows, all, showAll } = useShownRows(page);
  // The file's name only from a checked code (the API's, normalised, else the link's): DR-XXXXX-bid-log.csv (SEC1).
  const csv = useCsv(api, page.dropId, normalizeDropCode(drop.code ?? "") ?? page.code);
  const { log } = page;
  const won = view.kind === "won" && result.winningBid !== null;
  const handle = result.winnerHandle ?? "";
  const seconds = silenceSeconds(result.closedAt, result.winningBid?.acceptedAt);
  // The Clock column (F100b, request 029), unless the server is older than 0.13.47 (no members: plan D3).
  // While the first page loads the column is drawn (no shift when 0.13.47's rows land).
  const clocks = !page.log.data || logHasClocks(rows);
  const span = clocks ? 5 : 4;
  return (
    <section aria-labelledby="winner-log" data-log="" className={`${styles.card} ${styles.log}`}>
      <div className={styles.logHead}>
        <h2 id="winner-log" className={styles.logTitle}>
          {t("winner.logT")}
        </h2>
        <span className={styles.logSub}>{t("winner.logSub")}</span>
      </div>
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
        <div className={styles.tableBox}>
          <table data-rows="" className={styles.table}>
            <colgroup>
              <col className={styles.colSeq} />
              <col className={styles.colTime} />
              <col />
              <col className={styles.colBid} />
              {clocks ? <col className={styles.colClock} /> : null}
            </colgroup>
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">{t("winner.colTime")}</th>
                <th scope="col">{t("winner.colPlayer")}</th>
                <th scope="col">{t("winner.colBid")}</th>
                {clocks ? <th scope="col">{t("winner.colClock")}</th> : null}
              </tr>
            </thead>
            <tbody>
              {won && seconds !== null ? (
                <tr data-end-row="" className={styles.endRow}>
                  <td colSpan={span}>
                    <span className={styles.endText}>
                      <TrophyGlyph className={styles.endIcon} />
                      {t("winner.endRowWide", { seconds, handle })}
                    </span>
                  </td>
                </tr>
              ) : won ? (
                <tr data-end-row="" className={styles.endRow}>
                  <td colSpan={span}>
                    <span className={styles.endText}>
                      <TrophyGlyph className={styles.endIcon} />
                      {t("winner.endRow", { handle })}
                    </span>
                  </td>
                </tr>
              ) : null}
              {log.data
                ? rows.map((bid) => (
                    <DeskRow
                      key={bid.seq}
                      bid={bid}
                      seq={num(bid.seq)}
                      fee={rowFee(bid.bidNumber, drop.ladderSantim)}
                      winner={won && bid.handle === handle}
                      clocks={clocks}
                    />
                  ))
                : [0, 1, 2].map((n) => (
                    <tr key={n} aria-hidden="true" className={styles.rowSkeleton}>
                      <td colSpan={span} />
                    </tr>
                  ))}
            </tbody>
          </table>
        </div>
      )}
      <div className={styles.logFoot}>
        <div className={styles.more}>
          <LogMore
            page={page}
            total={result.totalBids}
            all={all}
            onShowAll={showAll}
            failedClassName={styles.moreFailed}
          />
        </div>
        <button
          type="button"
          data-csv=""
          onClick={csv.download}
          disabled={csv.busy}
          aria-busy={csv.busy || undefined}
          className={`${styles.csv} focus-ring`}
        >
          {t("winner.csv")}
        </button>
      </div>
    </section>
  );
}

/**
 * A row of the table: the bid's number in the log, its server time to the ms, the player (mask only if sent), the fee,
 * and its clock when the log carries clocks (request 029: "0:03 → 0:10", red at 0:01 or less, "—" when unknown).
 */
const DeskRow = memo(function DeskRow({
  bid,
  seq,
  fee,
  winner,
  clocks,
}: {
  bid: Schemas["PublicBid"];
  seq: string;
  fee: number | undefined;
  winner: boolean;
  clocks: boolean;
}) {
  const etb = useFormatEtb();
  const msTime = useMsTime();
  return (
    <tr
      data-seq={bid.seq}
      data-winner-row={winner ? "" : undefined}
      className={winner ? styles.rowWinner : undefined}
    >
      <td className={styles.seq}>{seq}</td>
      <td className={styles.time}>{msTime(bid.acceptedAt)}</td>
      <td>
        <span className={styles.player}>
          <Avatar nickname={bid.handle} size="sm" />
          <span className={styles.playerText}>
            <b>{bid.handle}</b>
            {bid.phoneMask ? (
              <MaskedPhone phoneMask={bid.phoneMask} className={styles.mask} />
            ) : null}
          </span>
        </span>
      </td>
      <td className={styles.fee}>{fee === undefined ? "—" : noBreak(etb(fee))}</td>
      {clocks ? (
        <td>
          <BidClock bid={bid} className={styles.clock} redClassName={styles.clockRed} />
        </td>
      ) : null}
    </tr>
  );
});

function Checks({ result }: { result: Schemas["DropResult"] }) {
  const t = useT("winner");
  const checks = useChecks(result);
  return (
    <aside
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
    </aside>
  );
}

/** More winners: 3 cards (the board's) and "All winners ›"; nothing while the list is empty or unread. */
function MoreWinners({ page }: { page: WinnerPage }) {
  const t = useT("winner");
  const result = useT("result");
  const etb = useFormatEtb();
  const others = moreWinners(page.winners.data?.items, page.dropId);
  if (others.length === 0) return null;
  return (
    <section aria-labelledby="winner-more" data-more="" className={styles.moreSection}>
      <div className={styles.moreHead}>
        <h2 id="winner-more" className={styles.moreTitle}>
          {t("moreT")}
        </h2>
        <ShellLink href="/winners/" className={`${styles.moreAll} focus-ring`}>
          {t("allWinners")}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      </div>
      <ul className={styles.moreGrid}>
        {others.map((winner) => {
          const photo = safePhoto(winner.imageMedium ?? winner.image);
          return (
            <li key={winner.dropId}>
              <ShellLink
                href={resultHref(winner) ?? "/winners/"}
                data-more-winner=""
                className={`${styles.moreCard} focus-ring`}
              >
                <span className={styles.moreStage}>
                  {photo ? (
                    <Photo src={photo} alt="" loading="lazy" className={styles.morePhoto} />
                  ) : null}
                  <DeliveredPill
                    winner={winner}
                    label={t("delivered")}
                    className={styles.moreChip}
                  />
                </span>
                <span className={styles.moreWho}>
                  <span className={styles.moreAvatar}>
                    <Avatar nickname={winner.winnerHandle} size="lg" />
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
                </span>
              </ShellLink>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
