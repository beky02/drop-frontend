"use client";

// The desktop Homes' skeletons (F98; no loading board: the PM's call, each the blocks of its page's board at the same
// sizes, plan D1, D4). In the first load, not the desktop chunks: HomeScreen draws them by CSS from 1024 px before the
// width or the session is known (the exported HTML), and as the chunks' holding; the chunks draw the same parts while
// their reads are out (the hero's slides, the greeting, Next up's wide card, a section's card row), so nothing moves from
// one moment to the next. Shapes are hidden from screen readers; the slow note is the one polite line (plan D9).
import { useT } from "@drop/i18n";
import { SlowNote } from "../../../shell/desktop/skeleton-parts";
import { CARD, PAGE, SHAPE, WELL, WRAP } from "../../../shell/desktop/skeleton-shapes";
import styles from "./skeleton.module.css";

/** The guest hero's slides while their reads are out: the headline, its line and the poster stage (F93's 392 px). */
export function HeroSlidesSkeleton() {
  return (
    <div aria-hidden="true" className={styles.slides}>
      <span className={styles.heroLeft}>
        <span className={`${SHAPE} ${styles.headline}`} />
        <span className={`${SHAPE} ${styles.headline}`} />
        <span className={`${SHAPE} ${styles.lead}`} />
        <span className={`${SHAPE} ${styles.lead}`} />
      </span>
      <span className={`${WELL} ${styles.stage}`} />
    </div>
  );
}

/** The Sign up row's place (Sign up free, How it works, Free practice, the ticks) before the page's chunk is in. */
function SignUpSkeleton() {
  return (
    <div aria-hidden="true" className={styles.below}>
      <span className={styles.ctaRow}>
        <span className={`${WELL} ${styles.cta}`} />
        <span className={`${SHAPE} ${styles.link}`} />
        <span className={`${SHAPE} ${styles.link}`} />
      </span>
      <span className={styles.ticks}>
        {[0, 1, 2].map((n) => (
          <span key={n} className={`${SHAPE} ${styles.tick}`} />
        ))}
      </span>
    </div>
  );
}

/** A desktop Home card's place (the short card at its 160 px stage, its full height). */
function CardSkeleton() {
  return (
    <span aria-hidden="true" className={`${CARD} ${styles.card}`}>
      <span className={`${WELL} ${styles.cardStage}`} />
      <span className={styles.cardName}>
        <span className={`${SHAPE} ${styles.cardNameBar}`} />
        <span className={`${SHAPE} ${styles.cardPrice}`} />
      </span>
      <span className={`${SHAPE} ${styles.cardLine}`} />
      <span className={`${SHAPE} ${styles.cardButton}`} />
    </span>
  );
}

/**
 * A section's row while the lists load: the head's place with the slow note at its end (where "See all" goes), then
 * three cards. The guest board's rhythm, or the signed-in one's (`signedIn`).
 */
export function CardRowSkeleton({
  slow,
  signedIn = false,
}: {
  slow?: boolean;
  signedIn?: boolean;
}) {
  return (
    <div
      data-card-row-skeleton=""
      data-signed-in={signedIn || undefined}
      className={styles.section}
    >
      <div className={styles.head}>
        <span aria-hidden="true" className={`${SHAPE} ${styles.title}`} />
        <SlowNote slow={slow} />
      </div>
      <div aria-busy="true" className={styles.grid}>
        {[0, 1, 2].map((n) => (
          <CardSkeleton key={n} />
        ))}
      </div>
    </div>
  );
}

/** The greeting's place while `/me` answers (its 40/48 line and the line under it). */
export function GreetingSkeleton() {
  return (
    <div aria-hidden="true" data-greeting-skeleton="" className={styles.greet}>
      <span className={styles.greetLine}>
        <span className={`${SHAPE} ${styles.greetTitle}`} />
      </span>
      <GreetingSubSkeleton />
    </div>
  );
}

/** The greeting's second line while its counts are on their way, under the real title (F98 review D1). */
export function GreetingSubSkeleton() {
  return (
    <span aria-hidden="true" data-greeting-sub-skeleton="" className={styles.greetSubLine}>
      <span className={`${SHAPE} ${styles.greetSub}`} />
    </span>
  );
}

/** Next up's wide card while its reads are out: the picture, the step's lines, the button column. */
export function WideCardSkeleton() {
  return (
    <div aria-hidden="true" data-wide-skeleton="" className={`${CARD} ${styles.wide}`}>
      <span className={`${WELL} ${styles.wideStage}`} />
      <span className={styles.wideMiddle}>
        <span className={`${SHAPE} ${styles.wideKicker}`} />
        <span className={`${SHAPE} ${styles.wideTitle}`} />
        <span className={`${SHAPE} ${styles.wideLine}`} />
        <span className={`${SHAPE} ${styles.wideBar}`} />
      </span>
      <span className={styles.wideSide}>
        <span className={`${WELL} ${styles.wideButton}`} />
        <span className={`${SHAPE} ${styles.wideLink}`} />
      </span>
    </div>
  );
}

/** The guest Home (F93's board): the hero (headline, Sign up row, poster stage), then a row of three cards. */
export function GuestHomeSkeleton({ slow }: { slow?: boolean }) {
  const common = useT("common");
  return (
    <div data-desktop-skeleton="home" className={PAGE}>
      <main className={WRAP}>
        <h1 className="sr-only">{common("navHome")}</h1>
        <div aria-busy="true" className={styles.hero}>
          <HeroSlidesSkeleton />
          <SignUpSkeleton />
        </div>
        <CardRowSkeleton slow={slow} />
      </main>
    </div>
  );
}

/** The signed-in Home (F97's board): the greeting, Next up's wide card, then a row of three cards. */
export function SignedInHomeSkeleton({ slow }: { slow?: boolean }) {
  const common = useT("common");
  return (
    <div data-desktop-skeleton="home-signed-in" className={PAGE}>
      <main className={`${WRAP} ${styles.signedInWrap}`}>
        <h1 className="sr-only">{common("navHome")}</h1>
        <div aria-busy="true">
          <GreetingSkeleton />
          <WideCardSkeleton />
        </div>
        <CardRowSkeleton slow={slow} signedIn />
      </main>
    </div>
  );
}
