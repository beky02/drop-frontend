"use client";

// My drops on desktop (F104; the owner's board "Desktop · My drops", 1440 px, from 1024 px; its own lazy chunk): the
// title and line, then the phone's three sections as wide rows with their actions on the right (Live now, Upcoming ·
// entry paid, Finished), and the sticky side column: the Daily limit card only while safer play is on (phase 1 hides
// limits: rule 12), and the Telegram help card from `/config`'s `support.chatUrl` (only an https Telegram link). The
// same reads and card rules as the phone (my-drops-data.ts, parts.tsx): nothing optimistic, every amount the API's.
import { meQuery, readOnMountWhenMarked, type ApiClient, type Schemas } from "@drop/api";
import { useFormatEtb, useT } from "@drop/i18n";
import { ChevronRightIcon, States } from "@drop/ui";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { GenericError } from "../../../components/generic-error";
import { useConfig } from "../../../config/use-config";
import type { Session } from "../../../lib/session";
import { useSettledSession } from "../../../lib/use-settled-session";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { ShellLink } from "../../../shell/shell-link";
import { LiveClockText } from "../../drops/live-clock";
import { telegramHref } from "../../help/support-links";
import {
  CHIP_TONE,
  EmptyCard,
  FINISHED_ID,
  LiveChip,
  LiveJoin,
  PaidChip,
  ShowMore,
  useScrollToFinished,
} from "../my-drops-screen";
import type { MyDropsState } from "../my-drops-data";
import {
  RowPhoto,
  UpGlyph,
  useFinishedCard,
  useLiveActionLabel,
  useLiveCard,
  useLiveNumbers,
  useStartLine,
  joinedHref,
} from "../parts";
import type { ReadAt } from "../use-overdue";
import styles from "./desktop.module.css";
import { MY_DROPS_LAYOUT as layout, MyDropsListSkeleton } from "./my-drops-skeleton";

type Row = Schemas["MyDropRow"];

export function DesktopMyDrops({
  state,
  api,
  session,
  toFinished,
}: {
  state: MyDropsState;
  api: ApiClient;
  session: Session;
  toFinished: boolean;
}) {
  const t = useT("myDrops");
  return (
    <div data-desktop-my-drops="" className={layout.page}>
      <div className={`${WRAP} ${layout.cols}`}>
        <main className={layout.main}>
          <h1 className={layout.title}>{t("title")}</h1>
          <p className={layout.sub}>{t("sub")}</p>
          <Body state={state} toFinished={toFinished} />
        </main>
        <Side api={api} session={session} />
      </div>
    </div>
  );
}

function Body({ state, toFinished }: { state: MyDropsState; toFinished: boolean }) {
  switch (state.kind) {
    case "loading":
      return <MyDropsListSkeleton />;
    case "failed":
      return (
        <div className={styles.state}>
          {state.offline ? (
            <States state="offline" onRetry={state.retry} retryBusy={state.busy} />
          ) : (
            <GenericError onRetry={state.retry} busy={state.busy} />
          )}
        </div>
      );
    case "empty":
      return (
        <div className={styles.empty}>
          <EmptyCard />
          <LiveJoin live={state.live} />
        </div>
      );
    case "ready":
      return (
        <>
          {state.live.length > 0 ? (
            <Section title="liveH">
              {state.live.map((row) => (
                <li key={row.dropId}>
                  <LiveRow row={row} readAt={state.readAt.get(row.dropId) ?? null} />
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
          <ShowMore more={state.activeMore} className={styles.more} />
          {state.finished.length > 0 ? (
            <FinishedSection toFinished={toFinished}>
              {state.finished.map((row) => (
                <li key={row.dropId}>
                  <FinishedRow row={row} />
                </li>
              ))}
            </FinishedSection>
          ) : null}
          <ShowMore more={state.finishedMore} className={styles.more} />
        </>
      );
  }
}

function Section({ title, children }: { title: "liveH" | "soonH"; children: ReactNode }) {
  const t = useT("myDrops");
  return (
    <section aria-label={t(title)} className={styles.section}>
      <h2 className={styles.h2}>{t(title)}</h2>
      <ul className={styles.list}>{children}</ul>
    </section>
  );
}

function FinishedSection({ toFinished, children }: { toFinished: boolean; children: ReactNode }) {
  const t = useT("myDrops");
  const ref = useScrollToFinished(toFinished);
  return (
    <section ref={ref} id={FINISHED_ID} aria-label={t("doneH")} className={styles.section}>
      <h2 className={styles.h2}>{t("doneH")}</h2>
      <ul className={styles.list}>{children}</ul>
    </section>
  );
}

/** A Live now row (the board's first card): the 96 px photo, LIVE and the clock, the state, the numbers, the button. */
function LiveRow({ row, readAt }: { row: Row; readAt: ReadAt | null }) {
  const t = useT("myDrops");
  // Destructured: the hook's object holds the card's ref (react-hooks/refs).
  const { ref, live, followed, mine, outbidBy, resultComing, action } = useLiveCard(row, readAt);
  const numbers = useLiveNumbers(mine);
  const label = useLiveActionLabel();
  return (
    <article
      ref={ref}
      data-live-card=""
      aria-label={row.product.name}
      className={`${styles.card} ${styles.liveCard}`}
    >
      <span className={`${styles.photo} ${styles.photoLive}`}>
        <RowPhoto product={row.product} className={styles.img} />
      </span>
      <div className={styles.text}>
        <div className={styles.chips}>
          <LiveChip className={styles.liveChip} />
          <span className={styles.clock}>
            <LiveClockText dropId={row.dropId} live={live} followed={followed} />
          </span>
        </div>
        <b className={styles.liveName}>{row.product.name}</b>
        {resultComing ? (
          <span className={styles.stateLine}>{t("resultComing")}</span>
        ) : outbidBy ? (
          <span className={styles.outbid}>
            <UpGlyph className={styles.upIcon} />
            {t("outbid", { handle: outbidBy })}
          </span>
        ) : null}
        <span className={styles.numbers}>
          <span>{numbers.used}</span>
          <span>{numbers.spent}</span>
        </span>
      </div>
      <ShellLink
        href={action.href}
        className={`${action.kind === "result" ? styles.soft : styles.bidBack} focus-ring`}
      >
        {label(action)}
      </ShellLink>
    </article>
  );
}

/** An upcoming row: the whole row to the waiting room ("you're in"); ✓ Entry paid on the right. */
function UpcomingRow({ row, readAt }: { row: Row; readAt: ReadAt | null }) {
  const start = useStartLine(row, readAt);
  return (
    <ShellLink
      href={joinedHref(row)}
      data-upcoming=""
      className={`${styles.card} ${styles.row} ${styles.lift} focus-ring`}
    >
      <span className={styles.photo}>
        <RowPhoto product={row.product} className={styles.img} />
      </span>
      <span className={styles.text}>
        <b className={styles.name}>{row.product.name}</b>
        <span className={start.moved ? styles.moved : styles.line}>{start.text}</span>
      </span>
      <PaidChip className={styles.paid} />
      <ChevronRightIcon aria-hidden="true" className={styles.chevron} />
    </ShellLink>
  );
}

/** A finished row: chip and date, the name, the result line; its button on the right (dark Claim, else outlined). */
function FinishedRow({ row }: { row: Row }) {
  const card = useFinishedCard(row);
  const { action } = card;
  return (
    <article
      data-finished-card=""
      aria-label={row.product.name}
      className={`${styles.card} ${styles.row}`}
    >
      <span className={styles.photo}>
        <RowPhoto product={row.product} className={styles.img} />
      </span>
      <div className={styles.text}>
        <span className={styles.chips}>
          <span className={`${styles.chip} ${CHIP_TONE[card.chip.tone]}`}>{card.chip.text}</span>
          <span className={styles.when}>{card.when}</span>
        </span>
        <b className={styles.name}>{row.product.name}</b>
        {card.line ? <span className={styles.line}>{card.line}</span> : null}
      </div>
      <ShellLink
        href={action.href}
        data-claim={action.kind === "claim" ? "" : undefined}
        className={`${action.kind === "claim" ? styles.claim : styles.soft} focus-ring`}
      >
        {action.label}
      </ShellLink>
    </article>
  );
}

/** The sticky side column: Daily limit (safer play only) and the Telegram help card (when `/config` has one). */
function Side({ api, session }: { api: ApiClient; session: Session }) {
  const config = useConfig(api);
  // The card says Telegram, and the contract only says a URL: the card only for a Telegram link (the shared rule).
  const telegram = config.fromServer ? telegramHref(config.support.chatUrl) : null;
  if (!config.flags.saferPlay && telegram === null) return null;
  return (
    <div className={layout.aside}>
      {config.flags.saferPlay ? <DailyLimit api={api} session={session} /> : null}
      {telegram ? <TelegramCard href={telegram} /> : null}
    </div>
  );
}

/**
 * The Daily limit card (safer play only): `Me.limits`, the `/me` the shell already holds (no other read). The bar is
 * clamped: what was spent may pass the limit while safer play was off (B20c).
 */
function DailyLimit({ api, session }: { api: ApiClient; session: Session }) {
  const t = useT("myDrops");
  const etb = useFormatEtb();
  const { signedIn } = useSettledSession(session);
  const me = useQuery({
    ...meQuery(api),
    enabled: signedIn,
    refetchOnMount: readOnMountWhenMarked,
  });
  const limits = me.data?.limits;
  if (!limits) return null;
  // Rounded down: a full bar only once the limit is reached, never with money left (money review M1).
  const share =
    limits.dailyLimitSantim > 0
      ? Math.min(100, Math.floor((limits.todaySpentSantim / limits.dailyLimitSantim) * 100))
      : 0;
  return (
    <section data-daily-limit="" aria-label={t("limitT")} className={styles.limit}>
      <h2 className={styles.limitTitle}>{t("limitT")}</h2>
      <span aria-hidden="true" className={styles.bar}>
        <span className={styles.fill} data-share={share} style={{ width: `${share}%` }} />
      </span>
      <p className={styles.limitLine}>
        {t("limitB", {
          used: etb(limits.todaySpentSantim),
          limit: etb(limits.dailyLimitSantim),
        })}
      </p>
      <ShellLink href="/me/limits/" className={`${styles.limitLink} focus-ring`}>
        {t("myLimits")}
        <span aria-hidden="true">&nbsp;›</span>
      </ShellLink>
    </section>
  );
}

/** "Question about a drop? We're on Telegram. Send us the drop code." — the support chat, in a new tab. */
function TelegramCard({ href }: { href: string }) {
  const t = useT("myDrops");
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      data-telegram=""
      className={`${styles.telegram} focus-ring`}
    >
      <span aria-hidden="true" className={styles.tgCircle}>
        <svg viewBox="0 0 24 24" className={styles.tgIcon}>
          <path d="M21 4L3 11l6 2 2 6 3-4 4 3z" fill="currentColor" />
        </svg>
      </span>
      <span className={styles.tgText}>
        <b className={styles.tgTitle}>{t("helpT")}</b>
        <span className={styles.tgBody}>{t("helpB")}</span>
      </span>
    </a>
  );
}
