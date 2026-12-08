"use client";

// The desktop Home's hero (F93: the owner's board, 1200 × 380): the phone's four poster slides, in the same order and
// on the same timing (6 s, looping, use-carousel.ts), each slide's headline and line left and its stage right at 1.65×
// (1.35× under 1200 px, plan D12). The pauses are the phone's: hover, keyboard focus, off screen, a hidden page and the
// sign-in modal (use-pauses.ts), ← → while focused; reduced motion shows slide 1 and never moves. Under the slides, never
// moving with them: the Sign up block left (Sign up free, How it works · 1 min, Free practice, the ticks) and the dots
// right (8 px, the shown one 22 px; an indicator only, F86). No new reads: the phone hero's (useHeroSlides).
import { useFormatEtb, useT } from "@drop/i18n";
import { useReducedMotion } from "@drop/ui";
import { Suspense, type CSSProperties, type ReactNode } from "react";
import { useDefaultDrop } from "../../../config/use-default-drop";
import { api as appApi } from "../../../lib/api";
import { ShellLink } from "../../../shell/shell-link";
import { useHeroSlides, type HeroProps } from "../hero/hero";
import type { HeroSlide } from "../hero/pick-slides";
import { DesktopSlides, SlideContent, type Terms } from "../hero/slides";
import { useCarousel, type DotSizes } from "../hero/use-carousel";
import { useOutsidePauses } from "../hero/use-pauses";
import { signInHref } from "../sign-in-href";
import styles from "./desktop.module.css";
import { HeroSlidesSkeleton } from "./home-skeletons";
import { PlayGlyph, TickGlyph, UserPlusGlyph } from "./icons";

/** The desktop board's dots: 8 px, the shown slide's 22 px. */
export const DESKTOP_DOTS: DotSizes = { size: 8, active: 22 };
/** The board's slide height. */
export const SLIDE_HEIGHT = 380;

// Room above and below for a big headline's glyphs, as the phone's viewport (hero.tsx).
const VIEWPORT: CSSProperties = { overflow: "hidden", touchAction: "pan-y", paddingBlock: 6 };
const SLIDE: CSSProperties = { height: SLIDE_HEIGHT };
const UNSEEN: CSSProperties = { ...SLIDE, visibility: "hidden" };

/** The ticks: Free to sign up · Max {`/config`'s max, never a literal: no answer, no tick} · Every bid public. */
function Ticks({ api }: { api: HeroProps["deps"]["api"] }) {
  const t = useT("home");
  const etb = useFormatEtb();
  const terms = useDefaultDrop(api ?? appApi);
  const max = terms.data?.maxSpendSantim;
  const ticks = [
    t("tick1"),
    ...(max === undefined ? [] : [t("tick2", { max: etb(max) })]),
    t("tick3"),
  ];
  return (
    <ul className={styles.ticks}>
      {ticks.map((tick) => (
        <li key={tick} className={styles.tick}>
          <span className={styles.tickIcon}>
            <TickGlyph />
          </span>
          {tick}
        </li>
      ))}
    </ul>
  );
}

/** The Sign up block: the page's one strong button, the two text links, the ticks. */
export function SignUpBlock({ api }: { api: HeroProps["deps"]["api"] }) {
  const t = useT("home");
  return (
    <div data-sign-up-block="" className={styles.ctaBlock}>
      <div className={styles.ctaRow}>
        <ShellLink href={signInHref()} data-strong="" className={`${styles.cta} focus-ring`}>
          <UserPlusGlyph />
          {t("cta")}
        </ShellLink>
        <ShellLink href="/story/?id=how" className={`${styles.textLink} rounded-xs focus-ring`}>
          <PlayGlyph />
          {t("how")}
        </ShellLink>
        <ShellLink href="/practice/" className={`${styles.textLink} rounded-xs focus-ring`}>
          {t("freePractice")}
        </ShellLink>
      </div>
      <Ticks api={api} />
    </div>
  );
}

/** The row under the slides: the Sign up block, and the dots under the picture. */
function Below({ api, dots }: { api: HeroProps["deps"]["api"]; dots?: ReactNode }) {
  return (
    <div className={styles.below}>
      <SignUpBlock api={api} />
      <div data-hero-dots="" aria-hidden="true" className={styles.dots}>
        {dots}
      </div>
    </div>
  );
}

export function DesktopHero(props: HeroProps) {
  return (
    <div className={styles.hero}>
      {/* `useSearchParams` (the sign-in modal's pause) waits for the browser: a boundary of its own. */}
      <Suspense fallback={<Waiting api={props.deps.api} />}>
        <HeroData {...props} />
      </Suspense>
    </div>
  );
}

/**
 * Before the reads have answered: the slides' skeleton (F98: the headline, its line and the stage, as the page's first
 * paint), the Sign up block already where it stays.
 */
function Waiting({ api }: { api: HeroProps["deps"]["api"] }) {
  return (
    <>
      <HeroSlidesSkeleton />
      <Below api={api} />
    </>
  );
}

function HeroData(props: HeroProps) {
  const hero = useHeroSlides(props);
  if (hero === null) return <Waiting api={props.deps.api} />;
  return <DesktopHeroSlides slides={hero.slides} terms={hero.terms} api={props.deps.api} />;
}

export function DesktopHeroSlides({
  slides,
  terms,
  api,
}: {
  slides: HeroSlide[];
  terms: Terms | null;
  api: HeroProps["deps"]["api"];
}) {
  const t = useT("home");
  const reduced = useReducedMotion();
  const [outsidePaused, watch] = useOutsidePauses();
  const carousel = useCarousel({
    count: slides.length,
    reduced,
    outsidePaused,
    dots: DESKTOP_DOTS,
  });
  const total = slides.length;
  // No slide: no hero, and the Sign up block stays (FRONTEND §3.1).
  if (total === 0) return <Below api={api} />;
  const drawn = carousel.withCopy ? [...slides, slides[0]!] : slides;
  return (
    <>
      {/* The keyboard's way in, as the phone's: the region itself, its ring drawn inside its edge. */}
      <div
        ref={watch}
        role="region"
        aria-roledescription="carousel"
        aria-label={t("hero.carL")}
        tabIndex={total > 1 ? 0 : undefined}
        className="focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo"
        {...carousel.handlers}
      >
        <div style={VIEWPORT}>
          <DesktopSlides.Provider value={true}>
            <div
              data-hero-track=""
              style={{
                display: "grid",
                gridAutoFlow: "column",
                gridAutoColumns: "100%",
                ...carousel.trackStyle,
              }}
            >
              {drawn.map((slide, index) => {
                const copy = index === total;
                const off = copy || index !== carousel.shown;
                const unseen = carousel.still && index !== carousel.position;
                return (
                  <div
                    key={copy ? "copy" : `${slide.kind}-${index}`}
                    data-slide={copy ? "copy" : slide.kind}
                    role={copy ? undefined : "group"}
                    aria-roledescription={copy ? undefined : "slide"}
                    aria-label={copy ? undefined : t("hero.of", { n: index + 1, total })}
                    aria-hidden={off || undefined}
                    inert={off}
                    style={unseen ? UNSEEN : SLIDE}
                  >
                    <SlideContent slide={slide} terms={terms} motion={!reduced && !off} />
                  </div>
                );
              })}
            </div>
          </DesktopSlides.Provider>
        </div>
      </div>
      <Below
        api={api}
        dots={
          total > 1
            ? slides.map((slide, index) => (
                <span
                  key={`${slide.kind}-${index}`}
                  className="block rounded-pill"
                  style={carousel.dotStyle(index)}
                />
              ))
            : null
        }
      />
    </>
  );
}
