import type { ComponentType, ReactNode } from "react";
import { ChevronRightIcon } from "../../icons";

/** A router link's props: the app passes `next/link`; packages/ui never imports Next. */
export type RowLinkAnchorProps = { href: string; className?: string; children: ReactNode };

export function PlainLink({ children, ...props }: RowLinkAnchorProps) {
  return <a {...props}>{children}</a>;
}

type RowLinkProps = {
  /** A line icon (24 px grid) in the row's 36 px tile. */
  icon?: ReactNode;
  /** The row's name ("My drops"). */
  title: string;
  /** A line under it ("2 waiting · 1 live"). */
  sub?: string;
  /** A small count or tag before the chevron (Me's yellow "1"); its text is part of the link's name. */
  badge?: ReactNode;
  href: string;
  /** The app's router link (`next/link`); a plain `<a>` by default. */
  Link?: ComponentType<RowLinkAnchorProps>;
};

/**
 * One row of a list (V2Me's groups; 05-design-system §4 "RowLink"; V2 of V1's SettingsRow): the whole row is one link,
 * at least 60 px tall, named by all its visible text (title, sub, badge: WCAG 2.5.3), with an icon tile on line-soft
 * and a decorative chevron. Put rows in a {@link RowGroup}.
 */
export function RowLink({ icon, title, sub, badge, href, Link = PlainLink }: RowLinkProps) {
  return (
    <Link
      href={href}
      className="flex min-h-15 items-center gap-s-5 rounded-sm py-s-3 text-text focus-ring"
    >
      {icon ? (
        <span
          aria-hidden="true"
          className="flex size-9 shrink-0 items-center justify-center rounded-md bg-line-soft text-text"
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block text-v2-body font-bold">{title}</span>
        {sub ? <span className="block text-caption text-text-3">{sub}</span> : null}
      </span>
      {badge ? <span className="shrink-0">{badge}</span> : null}
      <ChevronRightIcon className="size-4.5 text-muted" />
    </Link>
  );
}
