"use client";

// The guest Home's hero (docs/drop-handoff-v3/FRONTEND.md §3; F78): the slides today's reads allow (pick-slides.ts),
// all one height (the tallest at this width, language and font: one CSS grid row, plan D10), so Sign up free below
// never moves; moving on their own (use-carousel.ts) unless something pauses them (use-pauses.ts). Screen readers get a
// carousel region, one slide at a time ("2 of 4"), the loop's copy and the slides off screen hidden and inert, no live
// region. No new reads: the lists Home passes down, the winners strip's `/winners` and the ticks row's `/config`.
import { useT } from "@drop/i18n";
import { useNow, useReducedMotion } from "@drop/ui";
import { Skeleton } from "@drop/ui/kit";
import { Suspense, type CSSProperties } from "react";
import { useDefaultDrop } from "../../../config/use-default-drop";
import { api as appApi } from "../../../lib/api";
import type { DropList } from "../drop-list";
import { useWinners, type HomeDeps } from "../home-data";
import { pickSlides, type HeroSlide } from "./pick-slides";
import { SlideContent } from "./slides";
import { useCarousel } from "./use-carousel";
import { useOutsidePauses } from "./use-pauses";

/** The board's hero height at 360 px (FRONTEND §3.2), for the skeleton before the reads answer. */
const BOARD_HEIGHT = 404;

type HeroProps = { live: DropList; upcoming: DropList; deps: HomeDeps };

/** `useSearchParams` (the sheet's pause) waits for the browser: a boundary of its own. */
export function Hero(props: HeroProps) {
  return (
    <Suspense fallback={<Placeholder />}>
      <HeroData {...props} />
    </Suspense>
  );
}

/** Before the reads answer: the first slide's place at the board's height (FRONTEND §9). */
function Placeholder() {
  return (
    <div
      aria-busy="true"
      className="flex flex-col justify-center"
      style={{ minHeight: BOARD_HEIGHT }}
    >
      <Skeleton variant="card" count={1} />
    </div>
  );
}

function HeroData({ live, upcoming, deps }: HeroProps) {
  const winners = useWinners(deps);
  const terms = useDefaultDrop(deps.api ?? appApi);
  // The phone's clock: a guest has no socket, so no server offset (F77 D10; the token-less offset is F83's).
  const now = useNow(60_000);
  // Every read answered (or failed: a failed one only takes away the slides it feeds, FRONTEND §9), so the slides come
  // once, at their height.
  if (
    live.isPending ||
    upcoming.isPending ||
    winners.isPending ||
    terms.isPending ||
    now === null
  ) {
    return <Placeholder />;
  }
  const slides = pickSlides({
    live: live.data?.items,
    upcoming: upcoming.data?.items,
    winners: winners.data?.items,
    nowMs: now,
  });
  return <HeroSlides slides={slides} maxSantim={terms.data?.maxSpendSantim ?? null} />;
}

const VIEWPORT: CSSProperties = { overflow: "hidden", touchAction: "pan-y" };

export function HeroSlides({
  slides,
  maxSantim,
}: {
  slides: HeroSlide[];
  maxSantim: number | null;
}) {
  const t = useT("home");
  const reduced = useReducedMotion();
  const [outsidePaused, watch] = useOutsidePauses();
  const carousel = useCarousel({ count: slides.length, reduced, outsidePaused });
  const total = slides.length;
  // No slide: no hero, and the button row below stays where it is (FRONTEND §3.1).
  if (total === 0) return null;
  const drawn = carousel.withCopy ? [...slides, slides[0]!] : slides;
  return (
    <div
      ref={watch}
      role="region"
      aria-roledescription="carousel"
      aria-label={t("hero.carL")}
      className="-mx-page-x"
      {...carousel.handlers}
    >
      <div style={VIEWPORT}>
        {/* One grid row: every slide as tall as the tallest, each the viewport's width; the row moves by whole widths. */}
        <div
          data-hero-track
          style={{
            display: "grid",
            gridAutoFlow: "column",
            gridAutoColumns: "100%",
            ...carousel.trackStyle,
          }}
        >
          {drawn.map((slide, index) => {
            const copy = index === total;
            // A screen reader reads the slide shown; the copy (slide 1 again, for the loop) never.
            const off = copy || index !== carousel.shown;
            // Seen only while it moves or is dragged in (checkScreen and the eye agree: nothing cut off at rest).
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
                className="flex flex-col justify-center px-page-x"
                style={unseen ? { visibility: "hidden" } : undefined}
              >
                <SlideContent slide={slide} maxSantim={maxSantim} motion={!reduced} />
              </div>
            );
          })}
        </div>
      </div>
      {total > 1 ? (
        <div className="flex justify-center">
          {slides.map((slide, index) => (
            <button
              key={`${slide.kind}-${index}`}
              type="button"
              aria-label={t("hero.of", { n: index + 1, total })}
              aria-current={index === carousel.shown || undefined}
              onClick={() => carousel.goTo(index)}
              className="flex size-tap-min items-center justify-center rounded-pill focus-ring"
            >
              <span
                aria-hidden="true"
                className="block rounded-pill"
                style={carousel.dotStyle(index)}
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
