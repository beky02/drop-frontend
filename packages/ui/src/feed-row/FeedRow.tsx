"use client";

import { agoParts } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { memo } from "react";
import { cx } from "../cx";
import { useNow } from "../hooks/use-now";
import { shownMask } from "../phone-mask";
import { Avatar } from "./Avatar";

type Bid = {
  /** The bidder's handle (`bidRow.handle`). */
  handle: string;
  /** The bid's number in the drop (`bidRow.seq`). */
  seq: number;
  /** When the server recorded it (`bidRow.at`, ISO). */
  at: string;
  /** The live socket's server offset, whole ms, so "6 s ago" is on the server's clock. */
  serverOffsetMs: number;
};

export type FeedRowProps = Bid &
  (
    | {
        kind: "bidder";
        /** `bidRow.phoneMask`: only if the bidder opted in; `null` → "Verified telebirr user · number hidden". */
        phoneMask: string | null;
        /** The user's own bid: "(you)" on a highlighted row. */
        you?: boolean;
      }
    /** A practice bot (F08): "Practice bot" instead of a phone line — it has no number to pass. */
    | { kind: "bot" }
  );

/**
 * One bid in the live feed (design-spec §3/§5), an `<li>` for the caller's `<ul>` (key it by `seq`): the bidder's
 * initial and handle, "(you)", the API's masked number or "number hidden" (never another number: {@link shownMask}),
 * `#seq` and how long ago. Memoised (all props are primitives), so a new bid re-renders only the new row; a tick
 * re-renders only each row's age, on the shared 1 s ticker.
 */
export const FeedRow = memo(function FeedRow(props: FeedRowProps) {
  const { handle, seq, at, serverOffsetMs } = props;
  const you = props.kind === "bidder" && props.you === true;
  const t = useT("live");
  const phoneLine = props.kind === "bot" ? t("bot") : (shownMask(props.phoneMask) ?? t("verified"));
  return (
    <li
      data-you={you || undefined}
      className={cx(
        "flex min-h-11.5 items-center gap-3 rounded-chip px-3 py-1.5",
        you && "bg-practice-bg",
      )}
    >
      <Avatar handle={handle} />
      <div className="min-w-0 flex-1">
        {/* `#seq` and the age share the handle's line, so the phone line below gets the row's whole width. When they
            don't all fit (Amharic at 360 px), the age wraps under them before the handle is cut: the handle's width is
            its own (`flex-auto`), and it is cut only when it alone is wider than the row (F06b D4). */}
        <div className="flex flex-wrap items-baseline justify-end gap-x-2">
          <p className="flex min-w-0 flex-auto items-baseline gap-1.5 text-small font-bold text-indigo">
            <span className="truncate">{handle}</span>
            {you ? <span className="shrink-0 font-normal text-indigo-2">{t("you")}</span> : null}
          </p>
          <p className="shrink-0 text-small font-bold text-indigo tabular-nums">
            {t("seq", { seq })}
          </p>
          <Ago at={at} serverOffsetMs={serverOffsetMs} />
        </div>
        <p className="text-small text-v1-secondary">{phoneLine}</p>
      </div>
    </li>
  );
});

/** "now", "6 s ago", "4 min ago" on the server's clock (core-ts `agoParts`), on the shared 1 s ticker. */
function Ago({ at, serverOffsetMs }: { at: string; serverOffsetMs: number }) {
  const t = useT("live");
  const now = useNow(1000);
  let text = "";
  if (now !== null) {
    const { minutes, seconds } = agoParts({
      atMs: Date.parse(at),
      clientNowMs: now,
      serverOffsetMs,
    });
    text =
      minutes > 0 ? t("agoMin", { n: minutes }) : seconds > 0 ? t("ago", { n: seconds }) : t("now");
  }
  return (
    <p className="shrink-0 text-micro text-v1-secondary">
      <time dateTime={at}>{text}</time>
    </p>
  );
}
