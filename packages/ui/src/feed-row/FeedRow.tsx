"use client";

import { agoParts } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { cx } from "../cx";
import { useNow } from "../hooks/use-now";
import { shownMask } from "../phone-mask";
import { Avatar } from "./Avatar";

type FeedRowProps = {
  /** The bidder's handle (`bidRow.handle`). */
  handle: string;
  /** `bidRow.phoneMask`: only if the bidder opted in; `null` → "Verified telebirr user · number hidden". */
  phoneMask: string | null;
  /** The bid's number in the drop (`bidRow.seq`). */
  seq: number;
  /** When the server recorded it (`bidRow.at`, ISO). */
  at: string;
  /** The live socket's server offset, so "6 s ago" is on the server's clock. */
  serverOffsetMs: number;
  /** The user's own bid: "(you)" on a highlighted row. */
  you?: boolean;
  /** A practice bot (F08): "Practice bot" instead of a phone line. */
  bot?: boolean;
};

/**
 * One bid in the live feed (design-spec §3/§5), an `<li>` for the caller's `<ul>`: the bidder's initial and handle,
 * "(you)", the API's masked number or "number hidden" (never another number: {@link shownMask}), `#seq` and how long
 * ago. Only the age re-renders on a tick: it reads the shared ticker at 1 s, which every row shares.
 */
export function FeedRow({ handle, phoneMask, seq, at, serverOffsetMs, you, bot }: FeedRowProps) {
  const t = useT("live");
  const mask = bot ? null : shownMask(phoneMask);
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
        {/* `#seq` and the age share the handle's line, so the phone line below gets the row's whole width. */}
        <div className="flex items-baseline gap-2">
          <p className="flex min-w-0 flex-1 items-baseline gap-1.5 text-small font-bold text-indigo">
            <span className="truncate">{handle}</span>
            {you ? <span className="shrink-0 font-normal text-indigo-2">{t("you")}</span> : null}
          </p>
          <p className="shrink-0 text-small font-bold text-indigo tabular-nums">
            {t("seq", { seq })}
          </p>
          <Ago at={at} serverOffsetMs={serverOffsetMs} />
        </div>
        <p className="text-small text-text-2">{bot ? t("bot") : (mask ?? t("verified"))}</p>
      </div>
    </li>
  );
}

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
    <p className="shrink-0 text-micro text-text-2">
      <time dateTime={at}>{text}</time>
    </p>
  );
}
