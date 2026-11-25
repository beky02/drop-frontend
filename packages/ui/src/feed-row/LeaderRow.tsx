"use client";

import { useLocale, useT } from "@drop/i18n";
import { useMemo } from "react";
import { cx } from "../cx";
import { Avatar } from "./Avatar";

export type LeaderRowProps = {
  /** Who leads now (`leaderHandle`). The caller leaves the row out while nobody has bid. */
  handle: string;
  /** The drop's bids so far (`bidCount`). */
  bidCount: number;
  /** The server says you lead (`you.isLeader`): the row turns green. */
  you: boolean;
};

/**
 * Who leads the drop (design-spec §5, 64 px): "Leading now", the leader's initial and handle ("(you)" when it's you),
 * and the drop's bid count. Green when it's you — only ever from the server. No phone line: design-spec §3 gives the
 * row none, and the leader's bid is the newest feed row right below it, with its mask or "number hidden" (a third
 * line made the row 76–100 px, design-match D1).
 */
export function LeaderRow({ handle, bidCount, you }: LeaderRowProps) {
  const t = useT("live");
  const locale = useLocale();
  // One formatter per language, not one per bid event (perf P1).
  const number = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  return (
    <div
      data-you={you || undefined}
      className={cx(
        "flex min-h-16 items-center gap-3 rounded-card px-4 py-2",
        you ? "bg-leading-bg" : "bg-white",
      )}
    >
      <Avatar handle={handle} size="lg" />
      <div className="min-w-0 flex-1">
        <p className={cx("text-small font-bold", you ? "text-leading" : "text-v1-secondary")}>
          {t("leaderLabel")}
        </p>
        <p className="flex items-baseline gap-1.5 text-body font-bold text-indigo">
          <span className="truncate">{handle}</span>
          {you ? <span className="shrink-0 text-small font-normal">{t("you")}</span> : null}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-title text-indigo tabular-nums">{number.format(bidCount)}</p>
        <p className="text-small text-v1-secondary">{t("bidsLabel", { count: bidCount })}</p>
      </div>
    </div>
  );
}
