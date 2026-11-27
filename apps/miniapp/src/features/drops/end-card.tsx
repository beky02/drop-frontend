"use client";

// The Drops tab's end card (the board's V2Drops §9): "New drops every Monday", to Me (where drop alerts are turned
// on). Dashed, a round bell, a chevron: built here (the kit's RowLink can't draw it).
import { useT } from "@drop/i18n";
import { BellIcon, ChevronRightIcon } from "@drop/ui";
import { ShellLink } from "../../shell/shell-link";

export function EndCard() {
  const t = useT("drops");
  return (
    <ShellLink
      href="/me/"
      className="mt-s-8 flex items-center gap-s-5 rounded-v2-btn border-[1.5px] border-dashed border-line-strong p-s-6 text-text focus-ring"
    >
      <span className="flex size-10 shrink-0 items-center justify-center rounded-pill bg-indigo-tint text-indigo">
        <BellIcon />
      </span>
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-body-s font-bold">{t("endTitle")}</span>
        <span className="text-caption text-text-3">{t("endSub")}</span>
      </span>
      <span aria-hidden="true" className="text-muted">
        <ChevronRightIcon />
      </span>
    </ShellLink>
  );
}
