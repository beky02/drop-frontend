"use client";

// A Home section's heading row (the boards' V2Home, F26a): the h2, an optional count badge (Live now's red with its
// dot, Starting soon's indigo tint) and "See all ›", described by the heading so each reads as its section's.
import { useFormatNumber, useT } from "@drop/i18n";
import { ShellLink } from "../../shell/shell-link";

export function SectionHeader({
  id,
  title,
  count,
  tone = "soon",
  seeAllHref,
  small = false,
}: {
  /** The heading's id: the section's `aria-labelledby` and the See all link's description. */
  id: string;
  title: string;
  count?: number;
  tone?: "live" | "soon";
  seeAllHref?: `/${string}`;
  /** "Your drops": 18/24 (the board's one smaller section heading). */
  small?: boolean;
}) {
  const t = useT("home");
  const formatNumber = useFormatNumber();
  return (
    <div className="flex min-h-7 items-center justify-between gap-s-3">
      <div className="flex min-w-0 items-center gap-s-3">
        <h2 id={id} className={`text-text ${small ? "text-v2-title" : "text-h3"}`}>
          {title}
        </h2>
        {count !== undefined ? (
          <span
            data-count={tone}
            className={`inline-flex h-6 shrink-0 items-center gap-1.25 rounded-pill px-2.25 text-caption font-bold tabular-nums ${
              tone === "live" ? "bg-red-tint text-red-text" : "bg-indigo-tint text-indigo"
            }`}
          >
            {tone === "live" ? (
              <span aria-hidden="true" className="size-1.75 rounded-pill bg-red" />
            ) : null}
            {formatNumber(count)}
          </span>
        ) : null}
      </div>
      {seeAllHref ? (
        <ShellLink
          href={seeAllHref}
          aria-describedby={id}
          className="-my-2.5 inline-flex min-h-tap-min shrink-0 items-center rounded-xs text-body-s font-semibold text-link focus-ring"
        >
          {t("seeAll")}
          <span aria-hidden="true">&nbsp;›</span>
        </ShellLink>
      ) : null}
    </div>
  );
}
