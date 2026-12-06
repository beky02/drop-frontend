// V3 Home's own line icons (F77): Sign up free, the links row, the players line (the final card draws the board's own,
// F87). Home's, so no other page's first load carries them (the kit's icons module is in every route's).
import { lineIcon } from "@drop/ui/kit";

export const UserPlusIcon = /*#__PURE__*/ lineIcon(
  "UserPlusIcon",
  <>
    <circle cx="9" cy="8" r="4" />
    <path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6" />
  </>,
);
export const PlayIcon = /*#__PURE__*/ lineIcon(
  "PlayIcon",
  <path d="M7 5v14l11-7z" fill="currentColor" />,
);
export const UsersIcon = /*#__PURE__*/ lineIcon(
  "UsersIcon",
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6" />
  </>,
);
