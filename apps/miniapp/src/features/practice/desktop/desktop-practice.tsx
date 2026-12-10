"use client";

// The practice pages on desktop (F110; the owner's Desktop row 7 boards, 1440 px; from 1024 px), in the shell's desktop
// chrome (the top bar above, the footer under it):
// - steps 1 and 2: the step row (← Back, the three bars, Skip), then the left column (the kicker, the title, the line,
//   the clock note or the quiz's answer, the next button) beside the right (the scripted round, then its outcomes or the
//   three people to pick from);
// - Done: "You've got it!" with the round's chips and the two buttons (See real drops, Practice again: no starter card,
//   plan D5) beside "In a real drop";
// - the free round: the stage card (Leave, the round's thumbnail, its name, PRACTICE, who's in it; the band; the clock,
//   the phase line, who leads) beside the bid card and Last bids.
// The step state, the round and the copy are the phone pages' (lesson-parts.tsx, done-parts.tsx, round-parts.tsx),
// handed in: this chunk lays them out. Nothing is charged and nothing is sent (rule 6).
import { useT } from "@drop/i18n";
import { CheckIcon, ClockIcon, InfoIcon } from "@drop/ui";
import { Button, type KitLinkProps } from "@drop/ui/kit";
import Link from "next/link";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { BackLink } from "../../../lib/back";
import { WRAP } from "../../../shell/desktop/skeleton-shapes";
import { ShellLink } from "../../../shell/shell-link";
import { Age } from "../../live/components/bid-feed";
import {
  BACK,
  BEATS,
  FILLED,
  OUTCOMES,
  PATH,
  PEOPLE,
  WATCH_WINNER,
  type LessonTerms,
  type ScriptedName,
  type TourStep,
} from "../lesson-data";
import { ArrowLeftIcon, PeopleIcon } from "../practice-icons";
import {
  AgainLink,
  useDoneChips,
  useDoneHeading,
  useRealFacts,
  type DoneModel,
} from "../done-parts";
import {
  Answer,
  Face,
  OUTCOME_TONES,
  choiceLook,
  useClockNote,
  type LessonModel,
  type PickGroup,
} from "../lesson-parts";
import type { RoundResult } from "../practice-result";
import {
  ClockFace,
  Mark,
  PhaseText,
  PlayerName,
  PracticeBidButton,
  PracticeChip,
  Thumb,
  type RoomModel,
} from "../round-parts";
import type { QuizPick } from "../use-pick";
import type { DesktopPracticeProps } from "./desktop-practice-lazy";
import { PRACTICE_BOX } from "./practice-skeleton";
import styles from "./desktop.module.css";

function AppLink({ href, ...props }: KitLinkProps) {
  return <Link href={href} {...props} />;
}

export function DesktopPractice({ view, group }: DesktopPracticeProps) {
  if (view.kind === "room") return <RoomPage model={view.model} />;
  if (view.kind === "done") return <DoneView model={view.model} onAgain={view.onAgain} />;
  return <LessonView model={view.model} group={group} />;
}

/** A lesson: the step row, then its two columns; the heading focused as each step opens (as the phone's). */
function LessonView({ model, group }: { model: LessonModel; group: PickGroup | undefined }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, [model.step]);
  return (
    <main data-desktop-practice="" className={PRACTICE_BOX.page}>
      <div className={WRAP}>
        <StepRow step={model.step} />
        <LessonPage model={model} heading={heading} group={group} />
      </div>
    </main>
  );
}

/** Done: the step row, then Done's columns; the heading focused as it opens (the round's end, read out). */
function DoneView({ model, onAgain }: { model: DoneModel; onAgain: (() => void) | undefined }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <main data-desktop-practice="" className={PRACTICE_BOX.page}>
      <div className={WRAP}>
        <StepRow step="done" />
        <DonePage model={model} heading={heading} onAgain={onAgain} />
      </div>
    </main>
  );
}

/** ← Back, the three bars (decorative: the kicker says the step), Skip to the free round (its room kept on Done). */
function StepRow({ step }: { step: TourStep }) {
  const t = useT("practice");
  const common = useT("common");
  return (
    <div className={PRACTICE_BOX.stepRow}>
      <BackLink href={BACK[step]} className={`${styles.back} focus-ring`}>
        <ArrowLeftIcon className={styles.backIcon} />
        {common("back")}
      </BackLink>
      <span aria-hidden="true" className={PRACTICE_BOX.bars}>
        {[0, 1, 2].map((i) => (
          <span key={i} className={`${styles.bar} ${i < FILLED[step] ? styles.barOn : ""}`} />
        ))}
      </span>
      {step !== "done" ? (
        <Link href={PATH.live} className={`${styles.skip} focus-ring`}>
          {t("skip")}
        </Link>
      ) : (
        <span aria-hidden="true" className={`${styles.skip} ${styles.keepRoom}`}>
          {t("skip")}
        </span>
      )}
    </div>
  );
}

function BeatRow({
  time,
  who,
  to,
  children,
}: {
  time: string;
  who: ScriptedName | null;
  to?: string;
  children: ReactNode;
}) {
  return (
    <li className={styles.beat}>
      <span className={`${styles.beatClock} ${time === "0:00" ? styles.beatClockEnd : ""}`}>
        {time}
      </span>
      <Face name={who} className={styles.beatFace!} />
      <span className={styles.beatText}>{children}</span>
      {to ? (
        <span className={styles.beatTo}>
          <span aria-hidden="true">→ </span>
          {to}
        </span>
      ) : null}
    </li>
  );
}

/** The scripted round: "3 people bid · …", its three beats, then 0:00. */
function RoundCard({ step, terms }: { step: "watch" | "quiz"; terms: LessonTerms }) {
  const t = useT("practice");
  const watch = step === "watch";
  return (
    <div className={`${styles.card} ${styles.listCard}`}>
      <p className={styles.roundHead}>
        <PeopleIcon className={styles.headIcon} />
        {watch ? t("wHead", { reset: terms.reset }) : t("qHead")}
      </p>
      <ol role="list">
        {BEATS[step].map((beat) => (
          <BeatRow key={beat.line} time={beat.time} who={beat.who} to={terms.reset}>
            {t(beat.line)}
          </BeatRow>
        ))}
        <BeatRow time="0:00" who={watch ? WATCH_WINNER : null}>
          {watch ? t("w4", { seconds: terms.seconds }) : t("q4")}
        </BeatRow>
      </ol>
    </div>
  );
}

function Outcomes() {
  const t = useT("practice");
  return (
    <ul role="list" className={`${styles.card} ${styles.listCard}`}>
      {OUTCOMES.map(({ line, tone }) => {
        const { circle, Icon } = OUTCOME_TONES[tone];
        return (
          <li key={line} className={`${styles.outcome} ${tone === "won" ? styles.outcomeWon : ""}`}>
            <span className={`${styles.outcomeMark} ${circle}`}>
              <Icon />
            </span>
            {t(line)}
          </li>
        );
      })}
    </ul>
  );
}

/** The quiz's three people, side by side: pressed when picked; a wrong pick shakes them (usePick). */
function Choices({ pick, group }: { pick: QuizPick; group: PickGroup | undefined }) {
  const t = useT("practice");
  return (
    <div ref={group} role="group" aria-label={t("qSub")} className={styles.choices}>
      {PEOPLE.map((name) => {
        const picked = pick.picked === name;
        return (
          <button
            key={name}
            type="button"
            aria-pressed={picked}
            onClick={() => pick.choose(name)}
            className={`${styles.choice} focus-ring ${choiceLook(picked, pick.right)}`}
          >
            <Face name={name} className={styles.choiceFace!} />
            <span className={styles.choiceName}>{name}</span>
          </button>
        );
      })}
    </div>
  );
}

function LessonPage({
  model,
  heading,
  group,
}: {
  model: LessonModel;
  heading: RefObject<HTMLHeadingElement | null>;
  group: PickGroup | undefined;
}) {
  const t = useT("practice");
  const { step, terms, pick } = model;
  const watch = step === "watch";
  const note = useClockNote(terms);
  return (
    <div className={PRACTICE_BOX.lesson}>
      <div className={PRACTICE_BOX.lessonLeft}>
        <p className={styles.kicker}>{t("label", { step: FILLED[step] })}</p>
        <h1 ref={heading} tabIndex={-1} className={styles.lessonTitle}>
          {watch ? t("wTitle") : t("qTitle")}
        </h1>
        <p className={styles.lessonSub}>{watch ? t("wSub") : t("qSub")}</p>
        {watch ? (
          <p className={styles.note}>
            <ClockIcon aria-hidden="true" className={styles.noteIcon} />
            <span>{note}</span>
          </p>
        ) : (
          <Answer pick={pick} className={styles.answer!} />
        )}
        <Button href={watch ? PATH.quiz : PATH.live} Link={AppLink} className={styles.cta}>
          {watch ? t("wNext") : t("qNext")}
        </Button>
      </div>
      <div className={PRACTICE_BOX.lessonRight}>
        <RoundCard step={step} terms={terms} />
        {watch ? <Outcomes /> : <Choices pick={pick} group={group} />}
      </div>
    </div>
  );
}

function DoneChips({ result }: { result: RoundResult }) {
  const chips = useDoneChips(result);
  return (
    <ul role="list" className={styles.chips}>
      {chips.map((chip) => (
        <li key={chip} className={styles.chip}>
          {chip}
        </li>
      ))}
    </ul>
  );
}

/** Done: the heading with the round's chips and the two buttons, beside "In a real drop". */
function DonePage({
  model,
  heading,
  onAgain,
}: {
  model: DoneModel;
  heading: RefObject<HTMLHeadingElement | null>;
  onAgain: (() => void) | undefined;
}) {
  const t = useT("practice");
  const { result, terms } = model;
  const { title, line } = useDoneHeading(result);
  const facts = useRealFacts(terms);
  const lost = result !== null && !result.won;
  return (
    <div className={PRACTICE_BOX.done}>
      <div className={PRACTICE_BOX.doneMain}>
        <div className={styles.doneHead}>
          <span className={`${styles.doneMark} ${lost ? styles.doneMarkLost : ""}`}>
            {lost ? (
              <ClockIcon aria-hidden="true" className={styles.doneIcon} />
            ) : (
              <CheckIcon aria-hidden="true" className={styles.doneIcon} />
            )}
          </span>
          <div className={styles.doneText}>
            <h1 ref={heading} tabIndex={-1} className={styles.doneTitle}>
              {title}
            </h1>
            {line ? <p className={styles.doneLine}>{line}</p> : null}
          </div>
        </div>
        {result ? <DoneChips result={result} /> : null}
        <div className={styles.doneButtons}>
          <Button href="/drops/" Link={ShellLink} className={styles.seeDrops}>
            {t("seeDrops")}
          </Button>
          {/* The ring as a utility, so focus-ring's halo joins it (a module's shadow would replace it). */}
          <AgainLink
            onAgain={onAgain}
            className={`${styles.again} shadow-[inset_0_0_0_1.5px_var(--c-line)] focus-ring`}
          >
            {t("again")}
          </AgainLink>
        </div>
      </div>
      <section aria-labelledby="practice-real" className={`${styles.card} ${PRACTICE_BOX.real}`}>
        <h2 id="practice-real" className={styles.realTitle}>
          {t("dReal")}
        </h2>
        <ul role="list">
          {facts.map((fact) => (
            <li key={fact} className={styles.fact}>
              <span aria-hidden="true" className={styles.factDot} />
              {fact}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** The free round: the stage card beside the bid card and Last bids. */
function RoomPage({ model }: { model: RoomModel }) {
  const t = useT("practice");
  const live = useT("live");
  const { state, maxBids, botCount } = model.view;
  return (
    <main data-desktop-practice="" className={PRACTICE_BOX.roomPage}>
      <h1 className="sr-only">{t("introTitle")}</h1>
      {/* Being outbid by a bot, read at once (the room's A3): an always-mounted region, as the phone's. */}
      <p className="sr-only" aria-live="assertive">
        {model.outbidBy ? live("outbid", { handle: model.outbidBy }) : ""}
      </p>
      <div className={`${WRAP} ${PRACTICE_BOX.roomColumns}`}>
        <div className={`${styles.card} ${PRACTICE_BOX.stageCard}`}>
          <div className={styles.roomHead}>
            <BackLink href={PATH.quiz} className={`${styles.leave} focus-ring`}>
              <ArrowLeftIcon className={styles.backIcon} />
              {t("leave")}
            </BackLink>
            <Thumb className={styles.thumb!} />
            <span className={styles.roomName}>
              <b className={styles.pName}>{t("pName")}</b>
              <span className={styles.pWho}>
                <PracticeChip className={styles.pChip!} />
                {/* Who's in it once the round starts (the intro's round is redrawn at Start). */}
                {state.status === "intro" ? null : <span>{t("pWho", { bots: botCount })}</span>}
              </span>
            </span>
          </div>
          <p className={styles.band}>
            <InfoIcon aria-hidden="true" className={styles.bandIcon} />
            {t("banner")}
          </p>
          <div className={styles.stage}>
            <ClockFace model={model} className={styles.clock!} />
            <PhaseText model={model} className={styles.phase!} />
            <Leader model={model} />
          </div>
        </div>
        <div className={PRACTICE_BOX.roomAside}>
          <div className={`${styles.card} ${styles.bidCard}`}>
            <PracticeBidButton model={model} className={styles.bid!} />
            {model.offer ? <p className={styles.oneBid}>{t("oneBid")}</p> : null}
            <p className={styles.left}>{t("spend", { left: state.myBidsLeft, maxBids })}</p>
            <p className={styles.free}>{t("hint")}</p>
          </div>
          <LastBids model={model} />
        </div>
      </div>
    </main>
  );
}

/** Who leads, in the paper box under the clock: the mark, "Leading now", the name and its line, the round's bid count. */
function Leader({ model }: { model: RoomModel }) {
  const t = useT("practice");
  const { leader } = model;
  if (!leader) return null;
  const count = model.view.state.bids.length;
  return (
    <div data-leader={leader.bot ? "bot" : "you"} className={styles.leader}>
      <Mark player={leader} className={styles.leaderMark!} />
      <span className={styles.leaderText}>
        <span className={styles.leaderLabel}>{t("leadL")}</span>
        <span className={styles.leaderName}>
          <PlayerName player={leader} className={styles.leaderHandle!} />
          {leader.bot ? <span className={styles.leaderLine}>· {leader.line}</span> : null}
        </span>
      </span>
      <span className={styles.count}>
        <b className={styles.countN}>{count}</b>
        <span className={styles.countL}>{t("bidsL", { count })}</span>
      </span>
    </div>
  );
}

/** The last three bids, newest first: bots labelled, the user's own row tinted (with their mask when signed in). */
function LastBids({ model }: { model: RoomModel }) {
  const t = useT("practice");
  const live = useT("live");
  if (model.rows.length === 0) return null;
  return (
    <section aria-labelledby="practice-last-bids" className={`${styles.card} ${styles.lastCard}`}>
      <h2 id="practice-last-bids" className={styles.lastTitle}>
        {t("recentL")}
      </h2>
      <ul role="list">
        {model.rows.map((row) => (
          <li
            key={row.seq}
            data-you={!row.bot || undefined}
            className={`${styles.lastRow} ${row.bot ? "" : "bg-indigo-tint"}`}
          >
            <Mark player={row} className={styles.lastMark!} />
            <span className={styles.lastWho}>
              <PlayerName player={row} className={styles.lastName!} />
              {row.line ? <span className={styles.lastLine}>{row.line}</span> : null}
            </span>
            <span className={styles.lastWhen}>
              <b className={styles.lastSeq}>{live("seq", { seq: row.seq })}</b>
              <Age at={row.at} serverOffsetMs={0} />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
