"use client";

// The desktop decision panel (F95; the boards' sticky right column): the kit tag, the name (the page's one h1), what the
// prize is worth and the drop's code to copy, the when box, the three cost tiles, the cover line, the one strong
// button, See all and Share, the not-refunded line, and the help row under the card. The button is F27a's bar read by
// `panelAction` (plan D3); every amount is the API's (`entryFeeSantim`, `ladderSantim`, `maxSpendSantim`, the wallet's
// balance), formatted at render (rule 3); the join is Detail's, with its one key per tap (rule 5). Nothing here shows
// joined, a lower balance or bids left before the server says so.
import type { Schemas } from "@drop/api";
import { useDateLine, useFormatDate, useFormatEtb, useT } from "@drop/i18n";
import type { LiveDrop } from "@drop/live";
import { Button, SupportRow } from "@drop/ui/kit";
import Link from "next/link";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { pushSheet } from "../../../lib/back";
import { helpHref } from "../../../lib/links";
import { SIGN_IN_SHEET } from "../../../lib/sign-in-pages";
import { useShowsCount } from "../../home/launch-mode";
import { isFreeEntry } from "../../join/entry-label";
import { remindsBeforeStart } from "../../join/sms-reminder";
import { ShareMenu } from "../../share/share-menu";
import type { Display } from "../content";
import { bidsCovered } from "../covers";
import type { DetailBar } from "../cta";
import { digitsOf } from "../detail-facts";
import { BriefcaseIcon, CopyIcon, ShareNodesIcon } from "../detail-icons";
import { ChevronIcon, TickIcon, telegram } from "../detail-more";
import { panelAction } from "./panel-action";
import { useStickyTop } from "./use-sticky-top";
import { WhenBox } from "./when-box";
import styles from "./desktop.module.css";

/** How long the chip says "Code copied". */
const COPIED_MS = 2000;

export interface PanelProps {
  drop: Schemas["DropDetail"];
  live: LiveDrop;
  signedIn: boolean;
  /** The page's bar (F27a, Detail's). */
  bar: DetailBar;
  /** A guest's bar as a member with no known balance would see it (plan D3), else null. */
  asMember: DetailBar | null;
  balanceSantim: number | null;
  /** The join is busy or held for its Retry-After. */
  busy: boolean;
  /** The server said the user is in and the page is on its way. */
  leaving: boolean;
  links: { wait: string; live: string; result: string; signInNext: string };
  onJoin: () => void;
  /** Opens the bid prices sheet; null until its chunk is in. */
  onPrices: (() => void) | null;
  /** G6's share page when the drop is shared (scheduled, paid), else null: no Share. */
  shareLink: string | null;
  /** `config.support.chatUrl` (https only), else null. */
  chatUrl: string | null;
  navigate: (href: `/${string}`) => void;
  /** `join.sheet.closedBody` when the last join was refused after the end and nothing was charged. */
  closedNote: string | null;
  smsReminders: boolean;
  reminderNowMs: number | null;
  /** The server's now on the 1 s tick, for the dates. */
  nowMs: number;
  display: Display;
  ownHandle: string | null;
}

/** The code chip: copies the code and says so on the chip for two seconds, read out once (plan D13). */
function CodeChip({ code }: { code: string }) {
  const t = useT("dropDetail");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), COPIED_MS);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copy = () => {
    void navigator.clipboard
      ?.writeText(code)
      .then(() => setCopied(true))
      .catch(() => {});
  };
  return (
    <>
      <button type="button" onClick={copy} className={`${styles.codeButton} focus-ring`}>
        <span data-copied={copied ? "" : undefined} className={styles.codeChip}>
          {copied ? (
            <>
              <TickIcon />
              {t("codeCopied")}
            </>
          ) : (
            <>
              {/* Named by what it shows, then what it does (the visible text is part of the name). */}
              {t("code")} <b>{code}</b> <CopyIcon />
              <span className="sr-only">{t("copyCode")}</span>
            </>
          )}
        </span>
      </button>
      <span role="status" className="sr-only">
        {copied ? t("codeCopied") : ""}
      </span>
    </>
  );
}

export function Panel(props: PanelProps) {
  const { drop, live, signedIn, bar, balanceSantim, busy, leaving, links } = props;
  const t = useT("dropDetail");
  const more = useT("dropMore");
  const join = useT("join");
  const drops = useT("drops");
  const home = useT("home");
  const card = useT("dropCard");
  const shareT = useT("share");
  const etb = useFormatEtb();
  const dateLine = useDateLine();
  const formatDate = useFormatDate();
  const shows = useShowsCount();
  const subId = useId();
  const aside = useRef<HTMLElement>(null);
  useStickyTop(aside);

  const action = panelAction(bar, props.asMember);
  const ended = action.kind === "ended";
  const running = drop.status === "LIVE" || drop.status === "PAUSED";
  const prize = drop.product.referencePriceSantim ?? null;
  const ladder = drop.ladderSantim;
  const min = Math.min(...ladder);
  const max = Math.max(...ladder);
  const free = isFreeEntry(drop.entryFeeSantim);
  const registeredCount =
    live.lobby?.registeredCount ?? live.snapshot?.registeredCount ?? drop.registeredCount;
  const openSignIn = () =>
    pushSheet(SIGN_IN_SHEET, window, { step: "start", reason: "join", next: links.signInNext });

  // The cover line (plan D4): a member who can join, what their balance covers; a joined player in a running drop,
  // the bids left from the room's `you`; a guest, the phase-1 line. Otherwise none.
  let cover: { text: string; strong: boolean } | null = null;
  if (!signedIn) {
    if (!ended) cover = { text: `${drops("freeLookT")} ${drops("freeLookB")}`, strong: false };
  } else if (bar.kind === "join" && balanceSantim !== null) {
    const covered = bidsCovered(drop, balanceSantim);
    if (covered !== null && covered >= 1) {
      cover = {
        text: more("covers", { balance: etb(balanceSantim), bids: covered }),
        strong: true,
      };
    }
  } else if (bar.kind === "enterLive" && live.you !== null && live.maxBids !== null) {
    cover = {
      text: more("bidsLeft", {
        left: Math.max(0, live.maxBids - live.you.bidsUsed),
        max: live.maxBids,
      }),
      strong: true,
    };
  }

  let button: ReactNode = null;
  let note: { text: string; live?: boolean } | null = null;
  switch (action.kind) {
    case "join": {
      const entry = free ? t("free") : etb(action.feeSantim);
      button = (
        <Button
          onClick={action.signIn ? openSignIn : props.onJoin}
          loading={action.signIn ? false : busy}
          describedBy={subId}
          className={styles.cta}
        >
          <span className="flex flex-col items-center">
            {t(action.live ? "joinLive" : "join", { entry })}
            <span id={subId} aria-hidden="true" className={styles.ctaSub}>
              {t("bidsFrom", { fee: etb(min) })}
            </span>
          </span>
        </Button>
      );
      if (action.live) note = { text: t("liveWarn"), live: true };
      else if (!free) note = { text: join("sheet.consent") };
      break;
    }
    case "waiting": {
      const when = dateLine(drop.startAt, props.nowMs);
      button = leaving ? (
        <Button loading className={styles.cta}>
          {card("inSoon")}
        </Button>
      ) : (
        <Link href={links.wait} data-testid="panel-wait" className={`${styles.soft} focus-ring`}>
          <TickIcon />
          {card("inSoon")}
        </Link>
      );
      note = {
        text: drop.postponedFromStartAt
          ? t("noteMoved", { when })
          : remindsBeforeStart(props.smsReminders, drop.startAt, props.reminderNowMs)
            ? t("noteIn", { when })
            : t("noteInQuiet", { when }),
      };
      break;
    }
    case "room":
      if (!free) note = { text: join("sheet.consent") }; // the board's joined-live panel keeps the line (D5)
      button = leaving ? (
        <Button loading className={styles.cta}>
          {home("backLive")}
        </Button>
      ) : (
        <Button href={links.live as `/${string}`} Link={Link} className={styles.cta}>
          <span className="flex flex-col items-center">
            {home("backLive")}
            {shows(registeredCount, drop.status) ? (
              <span className={styles.ctaSub}>{home("bidding", { count: registeredCount })}</span>
            ) : null}
          </span>
        </Button>
      );
      break;
    case "line":
      button = (
        <p data-tone={action.line === "low" ? "low" : undefined} className={styles.stateLine}>
          {action.line === "low"
            ? t("demoLow")
            : action.line === "opensAt"
              ? t("opensAt", { time: dateLine(action.at ?? drop.registrationOpensAt, props.nowMs) })
              : action.line === "closed"
                ? t("closed")
                : t("paused")}
        </p>
      );
      break;
    case "ended":
      button = (
        <Button
          href={links.result as `/${string}`}
          Link={Link}
          variant="secondary"
          className={styles.cta}
        >
          {t("seeResult")}
        </Button>
      );
      if (props.closedNote) note = { text: props.closedNote };
      break;
    case "signIn":
      button = (
        <Button onClick={openSignIn} className={styles.cta}>
          {t("signIn")}
        </Button>
      );
      break;
  }

  // Ended (plan C12): cancelled, or the winner's handle; the approved lines only.
  const cancelled = drop.status === "CANCELLED";
  const winner = drop.winnerHandle ?? null;
  const banner =
    ended && (cancelled || winner) ? (
      <div className={styles.banner} data-testid="ended-banner">
        <b className={styles.bannerTitle}>
          {cancelled ? home("cancelled") : drops("wonBy", { handle: winner ?? "" })}
        </b>
        {cancelled ? <span className={styles.bannerSub}>{more("fairCancelSub")}</span> : null}
      </div>
    ) : null;

  return (
    <aside ref={aside} className={styles.aside} data-testid="panel">
      <div className={`${styles.card} ${styles.panel}`}>
        {drop.product.kind === "KIT" ? (
          <span className={styles.kitTag}>
            <BriefcaseIcon />
            {t("kitTag")}
          </span>
        ) : null}
        <h1 className={styles.h1}>{drop.product.name}</h1>
        <div className={styles.prizeRow}>
          {prize !== null ? (
            <div>
              <span className={styles.label}>{t("prizeWorth")}</span>
              <b className={styles.prize}>{etb(prize)}</b>
            </div>
          ) : (
            <span />
          )}
          {drop.code ? <CodeChip code={drop.code} /> : null}
        </div>
        {/* Ended with no winner to name (an end with no bids): no box, never an empty when box (review Q7). */}
        {ended ? (
          banner
        ) : (
          <WhenBox
            drop={drop}
            live={live}
            signedIn={signedIn}
            display={props.display}
            ownHandle={props.ownHandle}
            nowMs={props.nowMs}
          />
        )}
        {ended ? null : (
          <>
            <div className={styles.costs} data-testid="cost">
              <div className={styles.cost}>
                <span className={styles.label}>{more("entry")}</span>
                <b className={styles.costValue}>{free ? t("free") : etb(drop.entryFeeSantim)}</b>
              </div>
              <div className={styles.cost}>
                <span className={styles.label}>{more("eachBid")}</span>
                <b className={styles.costValue}>
                  {min === max ? etb(min) : `${etb(min)}–${digitsOf(etb(max))}`}
                </b>
              </div>
              <div className={styles.cost} data-max="">
                <span className={styles.label}>{more("maxSpend")}</span>
                <b className={styles.costValue}>{etb(drop.maxSpendSantim)}</b>
              </div>
            </div>
            {cover ? (
              <p
                data-testid="cover"
                data-tone={cover.strong ? "strong" : undefined}
                className={styles.cover}
              >
                {cover.text}
              </p>
            ) : null}
            {props.onPrices ? (
              <button
                type="button"
                onClick={props.onPrices}
                className={`${styles.textLink} ${styles.prices} focus-ring`}
              >
                {more("seePrices")} ›
              </button>
            ) : null}
          </>
        )}
        {button}
        {/* See all only while the drop runs (spec §6.9; the board's live row, where Share isn't); before it, Share alone
            (Remind me is out, C3). Neither (joined live with no share, ended): no row. */}
        {running || props.shareLink ? (
          <div className={styles.row}>
            {running ? (
              <Link href="/drops/" className={`${styles.rowButton} focus-ring`}>
                {more("seeAll")}
              </Link>
            ) : null}
            {props.shareLink ? (
              <ShareMenu
                link={props.shareLink}
                message={shareT("msg", {
                  product: drop.product.name,
                  when: formatDate(drop.startAt, "shareDay"),
                  entry: etb(drop.entryFeeSantim),
                })}
                className={`${styles.rowButton}`}
              >
                <ShareNodesIcon />
                {t("share")}
              </ShareMenu>
            ) : null}
          </div>
        ) : null}
        {note ? (
          <p
            data-testid="panel-note"
            data-tone={note.live ? "live" : undefined}
            className={styles.note}
          >
            {note.text}
          </p>
        ) : null}
      </div>
      {props.chatUrl && telegram(props.chatUrl) ? (
        <a
          href={props.chatUrl}
          target="_blank"
          rel="noopener noreferrer"
          data-testid="help-card"
          className={`${styles.help} focus-ring`}
        >
          <span aria-hidden="true" className={styles.helpIcon}>
            <svg viewBox="0 0 24 24">
              <path d="M21 4L3 11l6 2 2 6 3-4 4 3z" fill="#fff" />
            </svg>
          </span>
          <span className={styles.helpText}>
            <b className={styles.helpTitle}>{more("helpTitle")}</b>
            <span className={styles.helpSub}>
              {more("helpSub")} {drop.code ?? drop.id}
            </span>
          </span>
          <ChevronIcon className={`${styles.chevron}`} />
        </a>
      ) : (
        <SupportRow
          code={drop.code ?? drop.id}
          sub={more("problemSub")}
          helpHref={helpHref(drop.code)}
          navigate={props.navigate}
        />
      )}
    </aside>
  );
}
