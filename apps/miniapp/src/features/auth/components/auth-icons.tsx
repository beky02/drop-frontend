// The auth boards' line icons (24 grid, stroke 2, round caps; the V2Auth board): decorative, beside their own text.
import type { ReactNode } from "react";

function Line({ size, children }: { size: number; children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      {children}
    </svg>
  );
}

/** The code step's PIN line (V3 Sign in · enter code). */
export const LockIcon = () => (
  <Line size={16}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Line>
);

/** The start step's trust line (V3 Sign in · start). */
export const ShieldIcon = () => (
  <Line size={18}>
    <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6l7-3z" />
    <path d="m9 12 2 2 4-4" />
  </Line>
);

/** Create account's arrow (V3 New player). */
export const ArrowRightIcon = () => (
  <Line size={20}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Line>
);
