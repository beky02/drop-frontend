"use client";

import { formatCountdown, remainingMs } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { cx } from "../cx";
import { NO_TIME, useNow } from "../hooks/use-now";
import { PHASE_RING, assertPhase } from "../phase/phases";

/** From this much time left, the live clock is the final one: red, pink ring, pulsing (design-spec §3). */
export const FINAL_MS = 10_000;

type Running = {
  /** The server's deadline (`deadlineAt`, ISO). */
  deadlineAt: string;
  /** The phase the drop is in (`phaseIndex`): the live ring's colour. */
  phaseIndex: number;
};

export type ClockCapsuleProps =
  /**
   * `live` counts down on the server's clock; `offline` (the socket is stale, C10) keeps counting from the last
   * deadline, grey — the clock runs on the server.
   */
  | ({ mode: "live" | "offline"; serverOffsetMs: number } & Running)
  /** The drop is PAUSED: the clock stands still at the pause's server time (the `paused` event's `serverTime`). */
  | ({ mode: "paused"; pausedAt: string } & Running)
  /** The drop has ended: `0:00`, grey. */
  | { mode: "ended" };

type Look = "live" | "final" | "grey";

const LOOK = {
  live: "bg-indigo ring-3",
  final: "bg-final-bg ring-3 ring-danger-bg",
  grey: "bg-offline",
} as const;

/**
 * The live room's clock (design-spec §3, TDD §6.3): the server's time left — core-ts `remainingMs` with the caller's
 * server offset, `formatCountdown` (`0:00` only at the deadline) — on the one shared `useNow(250)` ticker, so only
 * the capsule re-renders on a tick. Indigo with the phase's ring while live; from {@link FINAL_MS} left red with a
 * pink ring, the digits pulsing each second where motion is allowed; grey when offline, paused, ended or out of time.
 * A `timer` that never announces its ticks (TDD §9).
 */
export function ClockCapsule(props: ClockCapsuleProps) {
  if (props.mode === "ended") return <Capsule leftMs={0} look="grey" />;
  assertPhase(props.phaseIndex);
  if (props.mode === "paused") {
    // Stood still: the time left at the pause, on the server's clock (core-ts README, "Clock inputs").
    const leftMs = remainingMs({
      deadlineMs: Date.parse(props.deadlineAt),
      clientNowMs: Date.parse(props.pausedAt),
      serverOffsetMs: 0,
    });
    return <Capsule leftMs={leftMs} look="grey" />;
  }
  return <Ticking {...props} />;
}

function Ticking({
  mode,
  deadlineAt,
  serverOffsetMs,
  phaseIndex,
}: Extract<ClockCapsuleProps, { serverOffsetMs: number }>) {
  const now = useNow(250);
  // `null` in the exported HTML: no time yet, so a placeholder instead of a countdown from 0.
  const leftMs =
    now === null
      ? null
      : remainingMs({ deadlineMs: Date.parse(deadlineAt), clientNowMs: now, serverOffsetMs });
  const look: Look =
    mode === "offline" || leftMs === 0
      ? "grey"
      : leftMs !== null && leftMs <= FINAL_MS
        ? "final"
        : "live";
  return (
    <Capsule
      leftMs={leftMs}
      look={look}
      ring={look === "live" ? PHASE_RING[phaseIndex] : undefined}
    />
  );
}

function Capsule({ leftMs, look, ring }: { leftMs: number | null; look: Look; ring?: string }) {
  const t = useT("live");
  return (
    <div
      data-look={look}
      className={cx(
        "inline-flex min-h-19 min-w-49 items-center justify-center rounded-full px-6 text-white",
        LOOK[look],
        ring,
      )}
    >
      <p role="timer" aria-live="off" className="text-clock tabular-nums">
        <span className="sr-only">{t("clockLabel")} </span>
        {leftMs === null ? (
          <span aria-hidden="true">{NO_TIME}</span>
        ) : (
          <span
            data-digits
            className={cx("inline-block", look === "final" && "motion-safe:animate-clock-pulse")}
          >
            {formatCountdown(leftMs)}
          </span>
        )}
      </p>
    </div>
  );
}
