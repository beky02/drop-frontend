import type { ReactNode } from "react";
import { cx } from "./cx";

// Icons drawn for F03a (the design-system boards aren't exported; report.md › Deviations). 24 × 24, stroked in
// the text colour, always decorative: the text next to an icon carries the meaning.
type IconProps = { className?: string };

function icon(name: string, paths: ReactNode) {
  function Icon({ className }: IconProps) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        focusable="false"
        className={cx("size-5 shrink-0", className)}
      >
        {paths}
      </svg>
    );
  }
  Icon.displayName = name;
  return Icon;
}

export const WalletIcon = icon(
  "WalletIcon",
  <>
    <path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V7Z" />
    <path d="M4 7V6a2 2 0 0 1 2-2h10v3" />
    <path d="M16 13.5h1.5" />
  </>,
);

export const TicketIcon = icon(
  "TicketIcon",
  <>
    <path d="M3 8a2 2 0 0 0 0 4 2 2 0 0 1 0 4v1a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-1a2 2 0 0 1 0-4 2 2 0 0 0 0-4V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v1Z" />
    <path d="M14 6v12" strokeDasharray="2 2.5" />
  </>,
);

export const CheckIcon = icon("CheckIcon", <path d="m5 12.5 4.5 4.5L19 7.5" />);

export const InfoIcon = icon(
  "InfoIcon",
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.5M12 7.5v.01" />
  </>,
);

export const WifiOffIcon = icon(
  "WifiOffIcon",
  <>
    <path d="M3 3l18 18" />
    <path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.6M19 13a10 10 0 0 0-2.4-1.8M2 9.5a15 15 0 0 1 4.5-2.8M22 9.5A15 15 0 0 0 11 5.1" />
    <path d="M12 20v.01" />
  </>,
);

/** Turns while something waits for the server; still (but shown) under reduced motion. */
export function Spinner({ className }: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cx("size-5 shrink-0 motion-safe:animate-spin", className)}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity={0.25} strokeWidth={3} />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth={3} strokeLinecap="round" />
    </svg>
  );
}
