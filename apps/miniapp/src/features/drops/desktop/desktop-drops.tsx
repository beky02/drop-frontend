"use client";

// All drops on desktop (F94: the owner's boards "All drops" and "All drops · guest", 1440 px; from 1024 px), in the
// shell's desktop chrome (the top bar above, the footer under it). F92's page from the same view (drops-view.ts): the
// same reads, sections, chips and live rules, laid out as the board:
// - the head: "Drops" (40/48) and the ● N LIVE pill (every live drop, hidden at 0; a click scrolls to Live now);
// - the sticky sidebar (sidebar.tsx) beside the main column, 32 px apart;
// - Live now and Tonight side by side while each has one card (big-rows.ts), else each its own row of two; F92's big
//   card as it is, the first live card's button the page's one strong one (a guest's soft: Sign up free is theirs), no
//   bell, no clock for a guest; joined, "N bidding · you're in";
// - the week's tiles 4 across (3 from 1024 to 1199 px), one section per day past 8; Just ended 2 per row (All only);
//   the end card with the desktop line.
// States as F92's: loading (2 big cards, 4 tiles), the error and offline G-states, the empty filter, nothing scheduled.
import type { ApiClient, Schemas } from "@drop/api";
import { useT } from "@drop/i18n";
import { States } from "@drop/ui";
import { Skeleton } from "@drop/ui/kit";
import { useId, type ReactNode } from "react";
import { GenericError } from "../../../components/generic-error";
import type { Session } from "../../../lib/session";
import { useDayWord } from "../../home/day-word";
import { BigCard } from "../big-card";
import { useTodayCaption, type DropsView } from "../drops-view";
import { EndCard } from "../end-card";
import { LiveDot } from "../section-heading";
import { laterDays, tonight, type Week } from "../week";
import { WeekTile } from "../week-tile";
import { bigRows, type BigRows } from "./big-rows";
import { DesktopEnded } from "./desktop-ended";
import styles from "./desktop.module.css";
import { Sidebar } from "./sidebar";

type Drop = Schemas["DropSummary"];

/** Tiles past this many skip their layout until near the screen (F92 plan D14: the first rows lay out at once). */
const EAGER_TILES = 8;

export function DesktopDrops({
  view,
  deps,
  status,
  banner,
}: {
  view: DropsView;
  deps: { api: ApiClient; session: Session };
  /** The first load's failure, read out (the page's `role="status"`). */
  status: ReactNode;
  /** The offline banner over a loaded list. */
  banner: ReactNode;
}) {
  const t = useT("drops");
  const common = useT("common");
  return (
    <main data-desktop-drops="" className={styles.page}>
      {status}
      {banner}
      <div className={styles.wrap}>
        <div className={styles.head}>
          <h1 className={styles.title}>{common("navDrops")}</h1>
          {view.liveCount !== null && view.liveCount > 0 ? (
            <button
              type="button"
              onClick={view.scrollToLive}
              className={`${styles.pillButton} focus-ring`}
            >
              <span className={styles.pill}>
                <LiveDot />
                {t("liveCount", { count: view.liveCount })}
              </span>
            </button>
          ) : null}
        </div>
        <div className={styles.layout}>
          <Sidebar view={view} deps={deps} />
          <div className={styles.main}>
            <Body view={view} />
          </div>
        </div>
      </div>
    </main>
  );
}

function Body({ view }: { view: DropsView }) {
  const t = useT("drops");
  const { failed, ready, type, guest } = view;
  if (failed) {
    return (
      <div className={styles.state}>
        {failed.network ? (
          <States state="offline" onRetry={failed.retry} retryBusy={failed.busy} />
        ) : (
          <GenericError onRetry={failed.retry} busy={failed.busy} body={t("errorBody")} />
        )}
      </div>
    );
  }
  if (ready === null) return <Loading slow={view.slow} />;
  return (
    <>
      {ready.nothing ? (
        <Empty line={t("nothing")} />
      ) : ready.empty ? (
        <Empty
          line={t(ready.empty)}
          action={
            <button
              type="button"
              onClick={() => view.setType("all")}
              className="mt-s-2 rounded-xs py-3.5 text-body-s font-bold text-link focus-ring"
            >
              {t("seeAll")}
              <span aria-hidden="true">&nbsp;›</span>
            </button>
          }
        />
      ) : (
        <Sections
          week={ready.shown}
          nowMs={ready.nowMs}
          guest={guest}
          liveId={view.liveId}
          listSettled={ready.listSettled}
          kits={type === "kit"}
        />
      )}
      {type === "all" ? <DesktopEnded winners={view.winners} /> : null}
      <div className={styles.endCard}>
        <EndCard guest={guest} desktop />
      </div>
    </>
  );
}

/** Loading: the two big cards side by side and a row of tiles (4, or 3 below 1200 px), and the slow note. */
function Loading({ slow }: { slow: boolean }) {
  const states = useT("states");
  return (
    <div aria-busy="true">
      {slow ? <p className="text-body-s text-text-3">{states("loadingSlow")}</p> : null}
      <div className={styles.loadingBig}>
        <Skeleton variant="card" />
        <Skeleton variant="card" />
      </div>
      {/* One Skeleton each: a `count` stacks them in one column. */}
      <div className={`${styles.tiles} ${styles.loadingTiles}`}>
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} variant="card" />
        ))}
      </div>
    </div>
  );
}

/** Nothing this week, or nothing under the filter: the line, and the way back. */
function Empty({ line, action }: { line: string; action?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <p className="text-body-s font-bold text-text">{line}</p>
      {action}
    </div>
  );
}

/** A section's heading: 24 px, with Live now's dot or a caption on the right (not sticky: the top bar is). */
function Heading({
  id,
  title,
  aside,
  dot = false,
}: {
  id: string;
  title: string;
  aside?: ReactNode;
  dot?: boolean;
}) {
  return (
    <div className={styles.heading}>
      <h2 id={id} className={styles.headingTitle}>
        {dot ? <LiveDot /> : null}
        {title}
      </h2>
      {aside ? <span className={styles.aside}>{aside}</span> : null}
    </div>
  );
}

function Sections({
  week,
  nowMs,
  guest,
  liveId,
  listSettled,
  kits,
}: {
  week: Week;
  nowMs: number;
  guest: boolean;
  liveId: string;
  listSettled: boolean;
  kits: boolean;
}) {
  const t = useT("drops");
  const todayId = useId();
  const laterId = useId();
  const dayWord = useDayWord();
  const todayCaption = useTodayCaption(nowMs);
  const days = laterDays(week.later, nowMs);
  const rows = bigRows(week.live.length, week.today.length);
  const firstBig = week.live[0] ?? week.today[0];
  const cards = (drops: Drop[], live: boolean) =>
    drops.map((drop, i) => (
      <li key={drop.id}>
        <BigCard
          drop={drop}
          guest={guest}
          strong={live && i === 0}
          priority={drop === firstBig}
          listSettled={listSettled}
          inLine={live}
        />
      </li>
    ));
  const liveNow =
    week.live.length > 0 ? (
      <BigSection
        id={liveId}
        rows={rows}
        heading={<Heading id={`${liveId}-h`} title={t("liveNow")} dot />}
      >
        {cards(week.live, true)}
      </BigSection>
    ) : null;
  const today =
    week.today.length > 0 ? (
      <BigSection
        id={todayId}
        rows={rows}
        heading={
          <Heading
            id={`${todayId}-h`}
            title={tonight(week.today) ? t("tonight") : t("today")}
            aside={todayCaption}
          />
        }
      >
        {cards(week.today, false)}
      </BigSection>
    ) : null;
  return (
    <>
      {liveNow || today ? (
        rows === "paired" ? (
          <div className={styles.paired}>
            {liveNow}
            {today}
          </div>
        ) : (
          <>
            {liveNow}
            {today}
          </>
        )
      ) : null}
      {week.later.length > 0 && days === null ? (
        <section aria-labelledby={laterId} className={`${styles.section} ${styles.later}`}>
          <Heading
            id={laterId}
            title={t("later")}
            aside={
              kits
                ? t("laterKits", { count: week.later.length })
                : t("laterCount", { count: week.later.length })
            }
          />
          <Tiles drops={week.later} from={0} />
        </section>
      ) : null}
      {days?.map(({ day, drops }, i) => (
        <DaySection
          key={day}
          title={dayWord(drops[0]!.startAt, nowMs)}
          aside={t("laterCount", { count: drops.length })}
          drops={drops}
          from={days.slice(0, i).reduce((sum, d) => sum + d.drops.length, 0)}
        />
      ))}
    </>
  );
}

/** Live now's or Tonight's section: one column of the pair, or (stacked) its own row of two columns. */
function BigSection({
  id,
  rows,
  heading,
  children,
}: {
  id: string;
  rows: BigRows;
  heading: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-h`}
      data-big={rows}
      className={`${styles.section} ${rows === "stacked" ? styles.stacked : ""}`}
    >
      {heading}
      <ul className={rows === "paired" ? styles.bigList : styles.bigGrid}>{children}</ul>
    </section>
  );
}

/** One day of the week past 8 later drops (F92 plan D3). */
function DaySection({
  title,
  aside,
  drops,
  from,
}: {
  title: string;
  aside: string;
  drops: Drop[];
  from: number;
}) {
  const id = useId();
  return (
    <section aria-labelledby={id} className={`${styles.section} ${styles.later}`}>
      <Heading id={id} title={title} aside={aside} />
      <Tiles drops={drops} from={from} />
    </section>
  );
}

/** The week's tiles, 4 across (3 below 1200 px); `from` is the first one's place among every later tile. */
function Tiles({ drops, from }: { drops: Drop[]; from: number }) {
  return (
    <ul className={styles.tiles}>
      {drops.map((drop, i) => (
        <li key={drop.id} className={styles.tile}>
          <WeekTile drop={drop} lazy={from + i >= EAGER_TILES} />
        </li>
      ))}
    </ul>
  );
}
