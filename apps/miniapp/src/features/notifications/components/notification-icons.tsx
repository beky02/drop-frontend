// H3's row icons (V2Notifications: 16 px on a 24 grid, stroke 2, round caps, in a 36 px tile), one per kind of notice.
// Decorative: every icon sits beside its row's own text. The tile's colours are the board's, as tokens.
import type { ReactNode } from "react";

/** The board's six kinds: an outbid, a prize, a drop's start, demo money in, a winner, a refund. */
export type NoticeIcon = "up" | "win" | "bell" | "top" | "crown" | "refund";

const PATHS: Record<NoticeIcon, ReactNode> = {
  up: <path d="M12 19V5M6 11l6-6 6 6" />,
  win: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
      <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4" />
      <path d="M12 13v4M8 21h8M9 17h6" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z" />
      <path d="M10 20a2 2 0 0 0 4 0" />
    </>
  ),
  top: <path d="M12 5v14M5 12h14" />,
  crown: <path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z" />,
  refund: (
    <>
      <path d="M4 12a8 8 0 1 0 2.3-5.7" />
      <path d="M4 4v4h4" />
    </>
  ),
};

/** The board's tile colours per kind (`IC` in V2Notifications' renderVals). */
const TILE: Record<NoticeIcon, string> = {
  up: "bg-amber-tint text-amber-text",
  win: "bg-yellow-tint text-yellow-text",
  bell: "bg-indigo-tint text-text",
  top: "bg-green-tint text-green-text",
  crown: "bg-yellow-tint text-yellow-text",
  refund: "bg-green-tint text-green-text",
};

export function NoticeIconTile({ icon }: { icon: NoticeIcon }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-9 shrink-0 items-center justify-center rounded-md ${TILE[icon]}`}
    >
      <svg
        width={16}
        height={16}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {PATHS[icon]}
      </svg>
    </span>
  );
}
