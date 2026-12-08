"use client";

// The desktop top bar's line icons at the board's sizes (F93, moved with the bar in F94): kept in the chrome's chunk, so
// it shares no icon module with another route's first load (memory: the route gate's chunking lessons).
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

export const BellGlyph = () => (
  <Line size={19}>
    <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
    <path d="M10 20a2 2 0 0 0 4 0" />
  </Line>
);
