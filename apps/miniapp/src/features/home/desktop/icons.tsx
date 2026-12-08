"use client";

// The desktop Home's own line icons at the board's sizes (F93): kept here, not in the kit's or Home's icon modules, so
// the desktop chunk shares no icon module with another route's first load (memory: the route gate's chunking lessons).
import type { ReactNode } from "react";

function Line({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      {children}
    </svg>
  );
}

export const GlobeGlyph = () => (
  <Line size={16}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" />
  </Line>
);

export const UserPlusGlyph = () => (
  <Line size={20}>
    <path d="M15 19a6 6 0 0 0-12 0" />
    <circle cx="9" cy="8" r="4" />
    <path d="M19 8v6M16 11h6" />
  </Line>
);

export const PlayGlyph = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d="M7 4.5v15l12-7.5z" fill="currentColor" />
  </svg>
);

export const TickGlyph = () => (
  <Line size={14}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Line>
);
