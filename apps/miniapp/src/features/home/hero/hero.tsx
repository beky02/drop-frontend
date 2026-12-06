"use client";

// The guest Home's hero (docs/drop-handoff-v3/FRONTEND.md §3; F78; the owner's poster slides, F85): the slides today's
// reads allow (pick-slides.ts), each at least the board's 338 px and all one height (the tallest at this width, language
// and font: one CSS grid row, F78 plan D10), so Sign up free below never moves; moving on their own (use-carousel.ts)
// unless something pauses them (use-pauses.ts). Screen readers get a carousel region, one slide at a time ("2 of 4"), the
// loop's copy and the slides off screen hidden and inert, no live region. No new reads: the lists Home passes down (products and kits, F83), the winners strip's `/winners` and the ticks
// row's `/config`.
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
import { SlideContent } from "./slides";
import { useCarousel } from "./use-carousel";
import { useOutsidePauses } from "./use-pauses";

type HeroProps = { live: DropList; upcoming: DropList; kits: HomeKits; deps: HomeDeps };

/** `useSearchParams` (the sheet's pause) waits for the browser: a boundary of its own. */
export function Hero(props: HeroProps) {
  return (
    <Suspense fallback={<HeroPlaceholder />}>
      <HeroData {...props} />
    </Suspense>
  );
}

function HeroData({ live, upcoming, kits, deps }: HeroProps) {
  const winners = useWinners(deps);
  const terms = useDefaultDrop(deps.api ?? appApi);
  // The server's minute: the shared lists' X-Server-Time for a guest (F83 plan D7), the phone's before one.
  const minute = useNow(60_000);
  const offset = useHomeOffset();
  const now =
    minute === null ? null : serverNowMs({ clientNowMs: minute, serverOffsetMs: offset ?? 0 });
  // Every read answered (or failed: a failed one only takes away the slides it feeds, FRONTEND §9), so the slides come
  // once, at their height.
  if (
    live.isPending ||
    upcoming.isPending ||
    kits.live.isPending ||
    kits.upcoming.isPending ||
    winners.isPending ||
    terms.isPending ||
    now === null
  ) {
    return <HeroPlaceholder />;
  }
  const slides = pickSlides({
    live: live.data?.items,
    upcoming: upcoming.data?.items,
    kits: merged(kits.live.data?.items ?? [], kits.upcoming.data?.items ?? []),
    winners: winners.data?.items,
    nowMs: now,
  });
  return <HeroSlides slides={slides} maxSantim={terms.data?.maxSpendSantim ?? null} />;
}

// A little room above and below: a big headline's glyphs reach past its line box, and the clip mustn't cut them.
const VIEWPORT: CSSProperties = { overflow: "hidden", touchAction: "pan-y", paddingBlock: 6 };
/** The board's slide: 338 px tall at 360 px, its content centred (F85). */
const SLIDE: CSSProperties = { minHeight: 338 };
const UNSEEN: CSSProperties = { ...SLIDE, visibility: "hidden" };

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
                style={unseen ? UNSEEN : SLIDE}
              >
                {/* The small loops only on the slide being read (not the copy or the slides off screen). */}
                <SlideContent slide={slide} maxSantim={maxSantim} motion={!reduced && !off} />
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
