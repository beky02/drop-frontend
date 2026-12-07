"use client";

// A Drops section's heading (F92, the owner's Version B board): 18 px, sticky at the top of the screen on the paper
// while its cards scroll under it (the header and chips scroll away), with a caption on the right ("Wed, Dec 9 · Hidar
// 30", "4 drops"). Pinned, it takes the board's hairline and soft shadow: a 1 px sentinel above it says when it left
// its place (IntersectionObserver; without one, never pinned). The shadow is set on the client after it pins: no inline
// style in the exported HTML (CSP), and no new utility in every route's stylesheet.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

const BELOW = "0px 0px 100000px 0px";

const PINNED: CSSProperties = {
  boxShadow: "0 1px 0 var(--c-line), 0 6px 16px rgba(27, 26, 58, 0.06)",
};

export function SectionHeading({
  id,
  title,
  aside,
  dot = false,
}: {
  id: string;
  title: string;
  aside?: string | null;
  /** Live now's blinking red dot before the title. */
  dot?: boolean;
}) {
  const sentinel = useRef<HTMLSpanElement>(null);
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const node = sentinel.current;
    if (node === null || typeof IntersectionObserver === "undefined") return;
    // The watched area runs far below the screen, so "not intersecting" means only "above the top": a fling or a
    // jump that carries the sentinel from below the screen straight past its top still changes it, and pins.
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (entry) setPinned(!entry.isIntersecting && entry.boundingClientRect.top < 0);
      },
      { rootMargin: BELOW },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <>
      <span ref={sentinel} aria-hidden="true" className="block h-px" />
      <div
        data-pinned={pinned || undefined}
        style={pinned ? PINNED : undefined}
        className="sticky top-0 z-20 -mx-page-x flex items-baseline justify-between gap-s-3 bg-paper px-page-x pt-s-4 pb-s-3"
      >
        <h2 id={id} className="flex items-center gap-s-3 text-v2-title font-extrabold text-text">
          {dot ? <LiveDot /> : null}
          {title}
        </h2>
        {aside ? <Aside>{aside}</Aside> : null}
      </div>
    </>
  );
}

function Aside({ children }: { children: ReactNode }) {
  return (
    <span className="shrink-0 text-micro font-semibold whitespace-nowrap text-text-3">
      {children}
    </span>
  );
}

/** The board's 7 px red dot, blinking only where motion is welcome. */
export function LiveDot() {
  return (
    <span
      aria-hidden="true"
      className="size-1.75 shrink-0 rounded-pill bg-red motion-safe:animate-live-blink"
    />
  );
}
