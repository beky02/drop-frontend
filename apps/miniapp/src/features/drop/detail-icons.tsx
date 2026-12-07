"use client";

// The MIX page's first-screen icons (F90), the board's line glyphs: in the feature, never the kit's icon module (an icon
// added there lands on every route: route-gate lessons). Decorative; the controls carry the names.
import { lineIcon } from "@drop/ui/kit";

export const ArrowLeftIcon = /*#__PURE__*/ lineIcon(
  "ArrowLeftIcon",
  <path d="M19 12H5M11 6l-6 6 6 6" />,
);
export const ShareNodesIcon = /*#__PURE__*/ lineIcon(
  "ShareNodesIcon",
  <>
    <circle cx="18" cy="5" r="3" />
    <circle cx="6" cy="12" r="3" />
    <circle cx="18" cy="19" r="3" />
    <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
  </>,
);
export const StopwatchIcon = /*#__PURE__*/ lineIcon(
  "StopwatchIcon",
  <>
    <circle cx="12" cy="13" r="8" />
    <path d="M12 9v4l2.5 1.5M9 2h6" />
  </>,
);
export const PeopleIcon = /*#__PURE__*/ lineIcon(
  "PeopleIcon",
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5.5 5.5 0 0 1 3.5 6" />
  </>,
);
export const CalendarIcon = /*#__PURE__*/ lineIcon(
  "CalendarIcon",
  <>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </>,
);
export const CopyIcon = /*#__PURE__*/ lineIcon(
  "CopyIcon",
  <>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M5 15V5a2 2 0 0 1 2-2h10" />
  </>,
);
export const TickIcon = /*#__PURE__*/ lineIcon("TickIcon", <path d="M5 12l5 5 9-10" />);
export const BriefcaseIcon = /*#__PURE__*/ lineIcon(
  "BriefcaseIcon",
  <>
    <rect x="3" y="7" width="18" height="13" rx="2" />
    <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2" />
  </>,
);
