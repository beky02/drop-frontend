// The vote's own icon (F81): the ballot box in the section's tile. The feature's, so no other page's first load
// carries it (the kit's icons module is in every route's).
import { lineIcon } from "@drop/ui/kit";

export const BallotIcon = /*#__PURE__*/ lineIcon(
  "BallotIcon",
  <>
    <path d="M9 11V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v6" />
    <path d="M5 13a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1z" />
    <path d="M5 15h14" />
  </>,
);
