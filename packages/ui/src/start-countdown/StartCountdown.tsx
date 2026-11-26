"use client";

import { countdownParts, remainingMs } from "@drop/core-ts";
import { useFormatDate, useT } from "@drop/i18n";
import { memo, useId } from "react";
import { NO_TIME, useNow } from "../hooks/use-now";

export interface StartCountdownProps {
  /** The drop's start (`startAt`, ISO): the server's time. */
  startAt: string;
  /**
   * The live socket's server offset (whole ms; `useLiveDrop` rounds the estimate), or `null` before the first pong:
   * then the start's date and time in Addis, never a countdown from the phone's own clock (TDD §6.3).
   */
  serverOffsetMs: number | null;
  /**
   * Before the first pong: the start's date (default), or — when the caller already shows it (B1's product line) — the
   * placeholder under "Starts in", so the date isn't read twice.
   */
  showDate?: boolean;
}

/**
 * B1's big countdown to a drop's start (design-spec §4): core-ts `remainingMs` to `startAt` with the server's offset,
 * on the one shared `useNow(250)` ticker, as days + `h:mm:ss` (`countdownParts`, as G6). `0:00` and "Starting now…"
 * from the start until the caller leaves for the live room (the server says when). A `timer` named by its label that
 * never announces its ticks (TDD §9); `–:––` in the exported HTML. Only the digits re-render on a tick.
 */
export function StartCountdown({ startAt, serverOffsetMs, showDate = true }: StartCountdownProps) {
  const t = useT("wait");
  const formatDate = useFormatDate();
  const startMs = Date.parse(startAt);
  // A start that isn't a date can't be counted down to (core-ts would throw mid-render): the placeholder.
  if (!Number.isSafeInteger(startMs)) return <Face days={0} clock={null} starting={false} />;
  if (serverOffsetMs === null) {
    if (!showDate) return <Face days={0} clock={null} starting={false} />;
    return (
      <p data-countdown="date" className="text-center text-title text-indigo">
        {t("startsAt", { time: formatDate(startAt, "startsAt") })}
      </p>
    );
  }
  return <Ticking startMs={startMs} serverOffsetMs={serverOffsetMs} />;
}

function Ticking({ startMs, serverOffsetMs }: { startMs: number; serverOffsetMs: number }) {
  const now = useNow(250);
  // `null` in the exported HTML and the hydration render: no time yet, so the placeholder.
  const left =
    now === null ? null : remainingMs({ deadlineMs: startMs, clientNowMs: now, serverOffsetMs });
  const parts = left === null ? null : countdownParts(left);
  return <Face days={parts?.days ?? 0} clock={parts?.clock ?? null} starting={left === 0} />;
}

/** What the countdown shows. Memoised: three of every four ticks change nothing, so they don't touch the DOM. */
const Face = memo(function Face({
  days,
  clock,
  starting,
}: {
  days: number;
  clock: string | null;
  starting: boolean;
}) {
  const t = useT("wait");
  const labelId = useId();
  return (
    <div data-countdown className="flex flex-col items-center text-center">
      <p id={labelId} className="text-small text-v1-secondary">
        {starting ? t("starting") : t("startsIn")}
      </p>
      <p
        role="timer"
        aria-live="off"
        aria-labelledby={labelId}
        className="flex flex-col items-center text-indigo"
      >
        {clock === null ? (
          <span aria-hidden="true" className="text-clock tabular-nums">
            {NO_TIME}
          </span>
        ) : (
          <>
            {days > 0 ? (
              <>
                <span data-days className="text-title">
                  {t("days", { days })}
                </span>{" "}
              </>
            ) : null}
            <span data-digits className="text-clock tabular-nums">
              {clock}
            </span>
          </>
        )}
      </p>
    </div>
  );
});
