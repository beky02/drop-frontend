import type { ComponentType, ReactNode } from "react";
import { cx } from "../../cx";
import { safePhoto } from "../../photo";
import { PlainLink, type KitLinkProps } from "../link";
import { Photo } from "../../product-photo/Photo";

type MiniDropCardProps = {
  /** The product's name, cut to one line. */
  name: string;
  /** The product photo in the thumb. Decorative: the name is beside it. Only an https (or inline) photo loads. */
  imageUrl?: string | null;
  /** The small line above the name, the screen's: the drop's pill and time ("LIVE 0:47", "Tonight 8:00 PM"). */
  badge?: ReactNode;
  /** One line of the user's state in this drop, the screen's: "Outbid · bid back ETB 10", "You're in". */
  stateLine: string;
  /** The state line's colour: amber for a warning (outbid), green for good news (in, leading). The words say it too. */
  tone?: "neutral" | "amber" | "green";
  /** Where the card goes (the live room, the waiting room). */
  href: string;
  /** The app's link component (`next/link` in the mini-app); a plain `<a>` by default. */
  Link?: ComponentType<KitLinkProps>;
};

const TONE = {
  neutral: "text-text-2",
  amber: "text-amber-text",
  green: "text-green-text",
} as const;

/**
 * A drop the user is in, on Home's "Your drops" strip (05-design-system §4 "MiniDropCard"): the thumb on its stage, the
 * name and one line of state. The whole card is one link, named by all its text.
 */
export function MiniDropCard({
  name,
  imageUrl,
  badge,
  stateLine,
  tone = "neutral",
  href,
  Link = PlainLink,
}: MiniDropCardProps) {
  const photo = imageUrl ? safePhoto(imageUrl) : null;
  return (
    <Link
      href={href}
      className="flex min-h-tap-min w-54 shrink-0 gap-s-4 rounded-v2-btn bg-white p-s-4 text-text shadow-card focus-ring"
    >
      <span className="size-12 shrink-0 overflow-hidden rounded-md bg-stage">
        {photo ? (
          <Photo
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="size-full object-contain"
          />
        ) : null}
      </span>
      {/* The spaces between the lines keep the link's name in words; a flex column doesn't draw them. */}
      <span className="flex min-w-0 flex-1 flex-col">
        {badge ? <span className="flex items-center gap-s-2">{badge}</span> : null}{" "}
        <span className={cx("truncate text-body-s font-bold", badge ? "mt-s-1" : undefined)}>
          {name}
        </span>{" "}
        {/* Up to two lines, never cut: the line can carry an amount ("Outbid · bid back ETB 10", F26a). */}
        <span className={cx("mt-0.5 line-clamp-2 text-caption font-bold", TONE[tone])}>
          {stateLine}
        </span>
      </span>
    </Link>
  );
}
