"use client";

import type { ComponentType, ReactNode } from "react";
import type { CardLinkProps } from "../drop-card/DropCard";
import { ChevronRightIcon } from "../icons";

/** A router link's props (the cards' link props). */
export type RowLinkProps = CardLinkProps;

type SettingsRowProps = {
  href: `/${string}`;
  /** The row's name ("My limits"). */
  label: ReactNode;
  /** A line under it, read as the link's description ("Daily ETB 300 · monthly ETB 2,000"). */
  description?: ReactNode;
  /** The app's router link (`next/link`); a plain `<a>` by default. */
  Link?: ComponentType<RowLinkProps>;
};

function PlainLink({ children, ...props }: RowLinkProps) {
  return <a {...props}>{children}</a>;
}

/**
 * One row of a settings list (F2: How it works, Fairness, My limits, Help): a link at least 48 px tall with a label,
 * an optional subtitle and a chevron. The link is named by all its visible text, label then subtitle (WCAG 2.5.3,
 * label in name). Renders an `<li>`: put the rows in a `<ul>`.
 */
export function SettingsRow({ href, label, description, Link = PlainLink }: SettingsRowProps) {
  return (
    <li className="border-b border-line last:border-0">
      <Link
        href={href}
        className="flex min-h-12 items-center justify-between gap-3 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
      >
        <span className="min-w-0">
          <span className="block text-body text-indigo">{label}</span>
          {description ? (
            <span className="block text-small text-v1-secondary">{description}</span>
          ) : null}
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-v1-secondary" />
      </Link>
    </li>
  );
}
