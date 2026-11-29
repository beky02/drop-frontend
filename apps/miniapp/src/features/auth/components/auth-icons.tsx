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

/** A3's "Send SMS again". */
export const MailIcon = () => (
  <Line size={16}>
    <rect x="3" y="5" width="18" height="13" rx="2" />
    <path d="M3 7l9 6 9-6" />
  </Line>
);

/** A3's "Call me with the code". */
export const CallIcon = () => (
  <Line size={16}>
    <path d="M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2z" />
  </Line>
);

/** A3's PIN safety line. */
export const LockIcon = () => (
  <Line size={13}>
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </Line>
);

/** A4's Suggest. */
export const SwapIcon = () => (
  <Line size={15}>
    <path d="M4 7h11l-3-3M20 17H9l3 3" />
  </Line>
);
