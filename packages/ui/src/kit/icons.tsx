import type { ReactNode } from "react";
import { cx } from "../cx";

// The kit's own line icons (F24a; 05-design-system §5: 2 px stroke, round caps and joins, 24 px grid, Lucide-like),
// beside V1's src/icons.tsx, which the kit also reuses (Bell, Wallet, Plus, Chevron*, Share, Check, Alert, Info,
// WifiOff, Clock, Spinner). Always decorative: the text or aria-label next to an icon carries the meaning.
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
        // 20 px unless the caller sizes it: Tailwind orders same-property utilities by value, so a passed `size-4`
        // would lose to a default `size-5` beside it.
        className={cx(/(^|\s)size-/.test(className ?? "") ? null : "size-5", "shrink-0", className)}
      >
        {paths}
      </svg>
    );
  }
  Icon.displayName = name;
  return Icon;
}

export const HomeIcon = /*#__PURE__*/ icon(
  "HomeIcon",
  <>
    <path d="m3 10.5 9-7 9 7" />
    <path d="M5 9.5V20h5v-6h4v6h5V9.5" />
  </>,
);
/** The boards' drop (V2Home…V2Me's nav): the Drops tab. */
export const DropIcon = /*#__PURE__*/ icon(
  "DropIcon",
  <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />,
);
export const TrophyIcon = /*#__PURE__*/ icon(
  "TrophyIcon",
  <>
    <path d="M8 4h8v5a4 4 0 0 1-8 0V4Z" />
    <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
    <path d="M12 13v4M9 21h6M10 17h4" />
  </>,
);
export const UserIcon = /*#__PURE__*/ icon(
  "UserIcon",
  <>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21a8 8 0 0 1 16 0" />
  </>,
);
export const SearchIcon = /*#__PURE__*/ icon(
  "SearchIcon",
  <>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </>,
);
export const CloseIcon = /*#__PURE__*/ icon("CloseIcon", <path d="M6 6l12 12M18 6 6 18" />);
export const CopyIcon = /*#__PURE__*/ icon(
  "CopyIcon",
  <>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V6a2 2 0 0 1 2-2h9" />
  </>,
);
export const HelpIcon = /*#__PURE__*/ icon(
  "HelpIcon",
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6v.6M12 17h.01" />
  </>,
);
// V3 Home (F77): the guest header's language chip, Sign up free, the links row, the players line, the final card.
export const GlobeIcon = /*#__PURE__*/ icon(
  "GlobeIcon",
  <>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
  </>,
);
export const UserPlusIcon = /*#__PURE__*/ icon(
  "UserPlusIcon",
  <>
    <circle cx="9" cy="8" r="4" />
    <path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" />
  </>,
);
export const PlayIcon = /*#__PURE__*/ icon("PlayIcon", <path d="M7 5v14l11-7z" />);
export const UsersIcon = /*#__PURE__*/ icon(
  "UsersIcon",
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
  </>,
);
export const ArrowRightIcon = /*#__PURE__*/ icon(
  "ArrowRightIcon",
  <path d="M5 12h14M13 6l6 6-6 6" />,
);
export const SparkleIcon = /*#__PURE__*/ icon(
  "SparkleIcon",
  <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6.5 6.5l2 2M15.5 15.5l2 2M6.5 17.5l2-2M15.5 8.5l2-2" />,
);
export const KeyOffIcon = /*#__PURE__*/ icon(
  "KeyOffIcon",
  <>
    <circle cx="8" cy="15" r="4" />
    <path d="m11 12 9-9M16 7l3 3M3 3l18 18" />
  </>,
);
export const ListIcon = /*#__PURE__*/ icon(
  "ListIcon",
  <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />,
);
