"use client";

import { useId, type ComponentType, type ReactNode } from "react";
import type { CardLinkProps } from "../drop-card/DropCard";
import { ChevronRightIcon } from "../icons";

/** A router link's props: named by the label alone, described by the subtitle. */
export type RowLinkProps = CardLinkProps & { "aria-labelledby"?: string };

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
 * an optional subtitle and a chevron. Renders an `<li>`: put the rows in a `<ul>`.
 */
export function SettingsRow({ href, label, description, Link = PlainLink }: SettingsRowProps) {
  const id = useId();
  return (
    <li className="border-b border-line last:border-0">
      <Link
        href={href}
        aria-labelledby={`${id}-label`}
        aria-describedby={description ? `${id}-description` : undefined}
        className="flex min-h-12 items-center justify-between gap-3 py-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo"
      >
        <span className="min-w-0">
          <span id={`${id}-label`} className="block text-body text-indigo">
            {label}
          </span>
          {description ? (
            <span id={`${id}-description`} className="block text-small text-text-2">
              {description}
            </span>
          ) : null}
        </span>
        <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-text-2" />
      </Link>
    </li>
  );
}
