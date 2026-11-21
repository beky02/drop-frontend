"use client";

import { useLocale, useT } from "@drop/i18n";
import { cx } from "../cx";
import { shownMask } from "../phone-mask";
import { Avatar } from "./Avatar";

type LeaderRowProps = {
  /** Who leads now (`leaderHandle`). The caller leaves the row out while nobody has bid. */
  handle: string;
  /** The leader's mask (`leaderPhoneMask`, or the latest `bidRow.phoneMask`); `null` → "number hidden". */
  phoneMask: string | null;
  /** The drop's bids so far (`bidCount`). */
  bidCount: number;
  /** The server says you lead (`you.isLeader`): the row turns green. */
  you: boolean;
};

/**
 * Who leads the drop (design-spec §5): "Leading now", the leader's initial, handle, the API's masked number or
 * "number hidden" ({@link shownMask}), and the drop's bid count. Green when it's you — only ever from the server.
 */
export function LeaderRow({ handle, phoneMask, bidCount, you }: LeaderRowProps) {
  const t = useT("live");
  const locale = useLocale();
  const mask = shownMask(phoneMask);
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
        <p className={cx("text-small font-bold", you ? "text-leading" : "text-text-2")}>
          {t("leaderLabel")}
        </p>
        <p className="flex items-baseline gap-1.5 text-body font-bold text-indigo">
          <span className="truncate">{handle}</span>
          {you ? <span className="shrink-0 text-small font-normal">{t("you")}</span> : null}
        </p>
        <p className="text-small text-text-2">{mask ?? t("verified")}</p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-title text-indigo tabular-nums">
          {new Intl.NumberFormat(locale).format(bidCount)}
        </p>
        <p className="text-small text-text-2">{t("bidsLabel")}</p>
      </div>
    </div>
  );
}
