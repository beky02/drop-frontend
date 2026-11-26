"use client";

import { useT } from "@drop/i18n";
import type { ReactNode } from "react";
import { ChevronLeftIcon } from "../../icons";
import { PlainLink, type KitLink } from "../bottom-nav/BottomNav";

export type BackBarProps = {
  /** The screen's title: its `h1`. */
  title: string;
  /** Where back goes: an internal path, never built from data. */
  backTo: `/${string}`;
  /** An optional action on the right (Share, Mark all read, the language toggle): it brings its own name. */
  right?: ReactNode;
  Link?: KitLink;
};

/**
 * The inner screens' top bar (05-design-system §4): the back link (a 48 px hit area, named "Back"), the title after it
 * and an optional right slot. 56 px, white, pinned to the top.
 */
export function BackBar({ title, backTo, right, Link = PlainLink }: BackBarProps) {
  const t = useT("common");
  return (
    <header className="sticky top-0 z-10 flex h-backbar-h items-center gap-s-1 bg-white pr-s-5 pl-s-1">
      <Link
        href={backTo}
        aria-label={t("back")}
        className="flex min-h-tap-min min-w-tap-min shrink-0 items-center justify-center rounded-pill text-indigo focus-ring"
      >
        <ChevronLeftIcon />
      </Link>
      <h1 className="min-w-0 flex-1 truncate text-h3 text-text">{title}</h1>
      {right ? <div className="flex shrink-0 items-center">{right}</div> : null}
    </header>
  );
}
