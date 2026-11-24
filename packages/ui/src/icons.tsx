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

export const WalletIcon = /*#__PURE__*/ icon(
  "WalletIcon",
  <>
    <path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V7Z" />
    <path d="M4 7V6a2 2 0 0 1 2-2h10v3" />
    <path d="M16 13.5h1.5" />
  </>,
);

export const TicketIcon = /*#__PURE__*/ icon(
  "TicketIcon",
  <>
    <path d="M3 8a2 2 0 0 0 0 4 2 2 0 0 1 0 4v1a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-1a2 2 0 0 1 0-4 2 2 0 0 0 0-4V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v1Z" />
    <path d="M14 6v12" strokeDasharray="2 2.5" />
  </>,
);

export const CheckIcon = /*#__PURE__*/ icon("CheckIcon", <path d="m5 12.5 4.5 4.5L19 7.5" />);

export const InfoIcon = /*#__PURE__*/ icon(
  "InfoIcon",
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5.5M12 7.5v.01" />
  </>,
);

export const WifiOffIcon = /*#__PURE__*/ icon(
  "WifiOffIcon",
  <>
    <path d="M3 3l18 18" />
    <path d="M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.6M19 13a10 10 0 0 0-2.4-1.8M2 9.5a15 15 0 0 1 4.5-2.8M22 9.5A15 15 0 0 0 11 5.1" />
    <path d="M12 20v.01" />
  </>,
);

// F03c: navigation, cards and the G1–G7 states.

/** Drops (bottom nav) and the empty drop list (G2): a parcel. */
export const DropsIcon = /*#__PURE__*/ icon(
  "DropsIcon",
  <>
    <path d="M12 3 3.5 7.5v9L12 21l8.5-4.5v-9L12 3Z" />
    <path d="M3.5 7.5 12 12l8.5-4.5M12 12v9M7.75 5.25l8.5 4.5" />
  </>,
);

/** Settings (bottom nav): two sliders. */
export const SettingsIcon = /*#__PURE__*/ icon(
  "SettingsIcon",
  <>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="10" cy="17" r="2" />
  </>,
);

/** A drop card's start-time badge. */
export const ClockIcon = /*#__PURE__*/ icon(
  "ClockIcon",
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </>,
);

/** "Turn on drop alerts" (G2). */
export const BellIcon = /*#__PURE__*/ icon(
  "BellIcon",
  <>
    <path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15L6 16Z" />
    <path d="M10 20.5a2 2 0 0 0 4 0" />
  </>,
);

/** Joining closed (G5). */
export const LockIcon = /*#__PURE__*/ icon(
  "LockIcon",
  <>
    <rect x="5" y="11" width="14" height="9" rx="2" />
    <path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </>,
);

/** On a break (G6). */
export const PauseIcon = /*#__PURE__*/ icon(
  "PauseIcon",
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M10 9v6M14 9v6" />
  </>,
);

/** Couldn't reach you (G7): a handset with a missed-call cross. */
export const PhoneMissedIcon = /*#__PURE__*/ icon(
  "PhoneMissedIcon",
  <>
    <path d="M5 4h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />
    <path d="m15 3 5 5M20 3l-5 5" />
  </>,
);

/** Payment failed (G4). */
export const AlertIcon = /*#__PURE__*/ icon(
  "AlertIcon",
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7.5V13M12 16.5v.01" />
  </>,
);

// F03b: the live room's bid button and status line.

/** Outbid (status line): an arrow up — someone bid above you. */
export const ArrowUpIcon = /*#__PURE__*/ icon("ArrowUpIcon", <path d="M12 19V5M6 11l6-6 6 6" />);

/** Reconnecting (the bid button while the socket is stale). */
export const RefreshIcon = /*#__PURE__*/ icon(
  "RefreshIcon",
  <>
    <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" />
    <path d="M4 4v4h4" />
    <path d="M4 13a8 8 0 0 0 14.5 4.5L20 16" />
    <path d="M20 20v-4h-4" />
  </>,
);

/** Top up (the bid button when the balance is short). */
export const PlusIcon = /*#__PURE__*/ icon("PlusIcon", <path d="M12 5v14M5 12h14" />);

export const ShareIcon = /*#__PURE__*/ icon(
  "ShareIcon",
  <>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
  </>,
);

export const ChevronLeftIcon = /*#__PURE__*/ icon("ChevronLeftIcon", <path d="m15 18-6-6 6-6" />);
export const ChevronRightIcon = /*#__PURE__*/ icon("ChevronRightIcon", <path d="m9 18 6-6-6-6" />);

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
