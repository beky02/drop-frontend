"use client";

// The guest Home's hero (docs/drop-handoff-v3/FRONTEND.md §3; F78; the owner's poster slides, F85): the slides today's
// reads allow (pick-slides.ts), each at least the board's 338 px and all one height (the tallest at this width, language
// and font: one CSS grid row, F78 plan D10), so Sign up free below never moves; moving on their own (use-carousel.ts)
// unless something pauses them (use-pauses.ts). Screen readers get a carousel region, one slide at a time ("2 of 4"), the
// loop's copy and the slides off screen hidden and inert, no live region. The dots only show which slide is on (the
// owner's "Dots only show", F86): the keyboard focuses the region and moves it by its arrows. No new reads: the lists
// Home passes down (products and kits, F83), the winners strip's `/winners` and the ticks row's `/config`.
import { useT } from "@drop/i18n";
import { serverNowMs } from "@drop/core-ts";
import { useNow, useReducedMotion } from "@drop/ui";
import { Suspense, type CSSProperties } from "react";
import { useDefaultDrop } from "../../../config/use-default-drop";
import { api as appApi } from "../../../lib/api";
import type { DropList } from "../drop-list";
import type { HomeKits } from "../guest-home";
import { useWinners, type HomeDeps } from "../home-data";
import { useHomeOffset } from "../server-offset";
import { merged } from "../../drops/drops-filter";
import { pickSlides, type HeroSlide } from "./pick-slides";
import { HeroPlaceholder } from "./placeholder";
import { SlideContent, type Terms } from "./slides";
import { useCarousel } from "./use-carousel";
import { useOutsidePauses } from "./use-pauses";

export type HeroProps = { live: DropList; upcoming: DropList; kits: HomeKits; deps: HomeDeps };

/** `useSearchParams` (the sheet's pause) waits for the browser: a boundary of its own. */
export function Hero(props: HeroProps) {
  return (
    <Suspense fallback={<HeroPlaceholder />}>
      <HeroData {...props} />
    </Suspense>
  );
}

function HeroData(props: HeroProps) {
  const hero = useHeroSlides(props);
  return hero === null ? (
    <HeroPlaceholder />
  ) : (
    <HeroSlides slides={hero.slides} terms={hero.terms} />
  );
}

/**
 * The slides today's reads allow, once every read has answered (or failed: a failed one only takes away the slides it
 * feeds, FRONTEND §9), with `/config`'s terms; `null` until then, so the slides come once, at their height. The phone's
 * hero and the desktop Home's (F93) both draw them.
 */
export function useHeroSlides({
  live,
  upcoming,
  kits,
  deps,
}: HeroProps): { slides: HeroSlide[]; terms: Terms | null } | null {
  const winners = useWinners(deps);
  const terms = useDefaultDrop(deps.api ?? appApi);
  // The server's minute: the shared lists' X-Server-Time for a guest (F83 plan D7), the phone's before one.
  const minute = useNow(60_000);
  const offset = useHomeOffset();
  const now =
    minute === null ? null : serverNowMs({ clientNowMs: minute, serverOffsetMs: offset ?? 0 });
  if (
    live.isPending ||
    upcoming.isPending ||
    kits.live.isPending ||
    kits.upcoming.isPending ||
    winners.isPending ||
    terms.isPending ||
    now === null
  ) {
    return null;
  }
  const slides = pickSlides({
    live: live.data?.items,
    upcoming: upcoming.data?.items,
    kits: merged(kits.live.data?.items ?? [], kits.upcoming.data?.items ?? []),
    winners: winners.data?.items,
    nowMs: now,
  });
  return { slides, terms: terms.data ?? null };
}

// A little room above and below: a big headline's glyphs reach past its line box, and the clip mustn't cut them.
const VIEWPORT: CSSProperties = { overflow: "hidden", touchAction: "pan-y", paddingBlock: 6 };
/** The board's slide: 338 px tall at 360 px, its content centred (F85). */
const SLIDE: CSSProperties = { minHeight: 338 };
const UNSEEN: CSSProperties = { ...SLIDE, visibility: "hidden" };
/**
 * The board's dot row (F86): 6 px apart, the dots 10 px under the slide (4 px here and the viewport's 6) and Sign up free
 * 14 px under them (2 px here and Home's 12, guest-home.tsx). Padding, not margins: a bottom margin would collapse into
 * Home's 12 px.
 */
const DOTS: CSSProperties = {
  display: "flex",
  justifyContent: "center",
  gap: 6,
  paddingTop: 4,
  paddingBottom: 2,
};

export function HeroSlides({ slides, terms }: { slides: HeroSlide[]; terms: Terms | null }) {
  const t = useT("home");
  const reduced = useReducedMotion();
  const [outsidePaused, watch] = useOutsidePauses();
  const carousel = useCarousel({ count: slides.length, reduced, outsidePaused });
  const total = slides.length;
  // No slide: no hero, and the button row below stays where it is (FRONTEND §3.1).
  if (total === 0) return null;
  const drawn = carousel.withCopy ? [...slides, slides[0]!] : slides;
  return (
    // The keyboard's way in (the poster slide has no link): the region itself, when there's another slide to move to; its
    // ring drawn inside its edge (it spans the screen, so an outer ring's sides would fall off it), as the live room's
    // full-width scroller draws it.
    <div
      ref={watch}
      role="region"
      aria-roledescription="carousel"
      aria-label={t("hero.carL")}
      tabIndex={total > 1 ? 0 : undefined}
      className="-mx-page-x focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo"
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
                style={unseen ? UNSEEN : SLIDE}
              >
                {/* The small loops only on the slide being read (not the copy or the slides off screen). */}
                <SlideContent slide={slide} terms={terms} motion={!reduced && !off} />
              </div>
            );
          })}
        </div>
      </div>
      {/* Only an indicator, as the board draws it: the slide's own "2 of 4" tells a screen reader. */}
      {total > 1 ? (
        <div data-hero-dots aria-hidden="true" style={DOTS}>
          {slides.map((slide, index) => (
            <span
              key={`${slide.kind}-${index}`}
              className="block rounded-pill"
              style={carousel.dotStyle(index)}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
