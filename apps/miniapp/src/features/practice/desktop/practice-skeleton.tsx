"use client";

// The desktop practice pages' shape before their content (F110; F98's pattern; no loading board, the boards' blocks at
// their sizes): the step row, then a lesson's two columns (the title column, the round card and its outcomes or three
// people), Done's heading beside "In a real drop", or the free round's stage card beside the bid card and Last bids. In
// the first load, not the desktop chunk: the practice pages draw it by CSS from 1024 px before the width is known (the
// exported HTML) and as the chunk's holding; the chunk lays its pages out in the same boxes. Shapes are hidden from
// screen readers; the page's h1 is there for them (F98's skeletons).
import { useT } from "@drop/i18n";
import { CARD, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import type { TourStep } from "../lesson-data";
import styles from "./skeleton.module.css";

/** The pages' boxes under the top bar (the skeleton's and the chunk's: nothing moves when the content arrives). */
export const PRACTICE_BOX = {
  page: styles.page,
  stepRow: styles.stepRow,
  bars: styles.bars,
  lesson: styles.lesson,
  lessonLeft: styles.lessonLeft,
  lessonRight: styles.lessonRight,
  done: styles.done,
  doneMain: styles.doneMain,
  real: styles.real,
  roomPage: `${styles.page} ${styles.roomPage}`,
  roomColumns: styles.roomColumns,
  stageCard: styles.stageCard,
  roomAside: styles.roomAside,
} as const;

const TITLES = { watch: "wTitle", quiz: "qTitle", done: "dTitle", live: "introTitle" } as const;

export function PracticeSkeleton({ step }: { step: TourStep | "live" }) {
  const t = useT("practice");
  return (
    <div
      data-desktop-skeleton="practice"
      aria-busy="true"
      className={step === "live" ? PRACTICE_BOX.roomPage : PRACTICE_BOX.page}
    >
      <h1 className="sr-only">{t(TITLES[step])}</h1>
      <div aria-hidden="true" className={WRAP}>
        {step === "live" ? (
          <RoomShapes />
        ) : (
          <>
            <span className={styles.stepRow}>
              <span className={`${SHAPE} ${styles.backShape}`} />
              <span className={styles.bars}>
                <span className={`${WELL} ${styles.barShape}`} />
                <span className={`${WELL} ${styles.barShape}`} />
                <span className={`${WELL} ${styles.barShape}`} />
              </span>
              <span className={`${SHAPE} ${styles.backShape}`} />
            </span>
            {step === "done" ? <DoneShapes /> : <LessonShapes quiz={step === "quiz"} />}
          </>
        )}
      </div>
    </div>
  );
}

function Rows({ count }: { count: number }) {
  return (
    <>
      {Array.from({ length: count }, (_, row) => (
        <span key={row} className={styles.row}>
          <span className={`${WELL} ${styles.rowClock}`} />
          <span className={`${SHAPE} ${styles.rowFace}`} />
          <span className={`${SHAPE} ${styles.lineM}`} />
        </span>
      ))}
    </>
  );
}

function LessonShapes({ quiz }: { quiz: boolean }) {
  return (
    <span className={styles.lesson}>
      <span className={styles.lessonLeft}>
        <span className={`${SHAPE} ${styles.kicker}`} />
        <span className={`${SHAPE} ${styles.title}`} />
        {quiz ? null : <span className={`${SHAPE} ${styles.title}`} />}
        <span className={`${SHAPE} ${styles.lineL}`} />
        {quiz ? null : <span className={`${WELL} ${styles.note}`} />}
        <span className={`${WELL} ${styles.button}`} />
      </span>
      <span className={styles.lessonRight}>
        <span className={`${CARD} ${styles.listCard}`}>
          <span className={`${SHAPE} ${styles.lineL}`} />
          <Rows count={4} />
        </span>
        {quiz ? (
          <span className={styles.choices}>
            <span className={`${WELL} ${styles.choice}`} />
            <span className={`${WELL} ${styles.choice}`} />
            <span className={`${WELL} ${styles.choice}`} />
          </span>
        ) : (
          <span className={`${CARD} ${styles.listCard}`}>
            <span className={`${SHAPE} ${styles.lineL}`} />
            <span className={`${SHAPE} ${styles.lineL}`} />
            <span className={`${SHAPE} ${styles.lineM}`} />
          </span>
        )}
      </span>
    </span>
  );
}

function DoneShapes() {
  return (
    <span className={styles.done}>
      <span className={styles.doneMain}>
        <span className={styles.doneHead}>
          <span className={`${WELL} ${styles.doneMark}`} />
          <span className={styles.doneText}>
            <span className={`${SHAPE} ${styles.title}`} />
            <span className={`${SHAPE} ${styles.lineL}`} />
          </span>
        </span>
        <span className={`${SHAPE} ${styles.chipsShape}`} />
        <span className={styles.buttons}>
          <span className={`${WELL} ${styles.button}`} />
          <span className={`${WELL} ${styles.buttonSmall}`} />
        </span>
      </span>
      <span className={`${CARD} ${styles.real} ${styles.realShapes}`}>
        <span className={`${SHAPE} ${styles.lineS}`} />
        <span className={`${SHAPE} ${styles.lineL}`} />
        <span className={`${SHAPE} ${styles.lineL}`} />
        <span className={`${SHAPE} ${styles.lineM}`} />
        <span className={`${SHAPE} ${styles.lineL}`} />
      </span>
    </span>
  );
}

function RoomShapes() {
  return (
    <span className={styles.roomColumns}>
      <span className={`${CARD} ${styles.stageCard} ${styles.stageShapes}`}>
        <span className={styles.headShapes}>
          <span className={`${SHAPE} ${styles.backShape}`} />
          <span className={`${WELL} ${styles.thumb}`} />
          <span className={styles.headText}>
            <span className={`${SHAPE} ${styles.lineL}`} />
            <span className={`${SHAPE} ${styles.lineS}`} />
          </span>
        </span>
        <span className={`${WELL} ${styles.clock}`} />
        <span className={`${SHAPE} ${styles.phase}`} />
        <span className={`${WELL} ${styles.leader}`} />
      </span>
      <span className={styles.roomAside}>
        <span className={`${CARD} ${styles.bidShapes}`}>
          <span className={`${WELL} ${styles.bid}`} />
          <span className={`${SHAPE} ${styles.lineL}`} />
          <span className={`${SHAPE} ${styles.lineM}`} />
        </span>
        <span className={`${CARD} ${styles.lastShapes}`}>
          <span className={`${SHAPE} ${styles.lineS}`} />
          <Rows count={3} />
        </span>
      </span>
    </span>
  );
}
