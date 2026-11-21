"use client";

import { formatCountdown, remainingMs } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { memo } from "react";
import { cx } from "../cx";
import { NO_TIME, useNow } from "../hooks/use-now";
import { PHASE_RING, assertPhase } from "../phase/phases";

/** From this much time left, the live clock is the final one: red, pink ring, pulsing (design-spec §3). */
export const FINAL_MS = 10_000;

/** The server's deadline (`deadlineAt`, ISO). */
type Deadline = { deadlineAt: string };
/** The live socket's server offset: whole ms (`useLiveDrop` rounds the estimate — core-ts throws on `.5`). */
type Offset = { serverOffsetMs: number };

export type ClockCapsuleProps =
  /** Counts down on the server's clock, the ring in the phase's colour (`phaseIndex`). */
  | ({ mode: "live"; phaseIndex: number } & Deadline & Offset)
  /** The socket is stale (C10): keeps counting from the last deadline, grey — the clock runs on the server. */
  | ({ mode: "offline" } & Deadline & Offset)
  /**
   * The drop is PAUSED: the clock stands still at the pause's server time (the `paused` event's `serverTime`). `null`
   * when the client doesn't know it — a PAUSED snapshot carries no pause time (contract request 005) — and then no
   * digits are shown: any other time would read wrong, or `0:00` as if the drop had ended.
   */
  | ({ mode: "paused"; pausedAt: string | null } & Deadline)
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
 * the capsule re-renders on a tick (and its face only when the digits or the look change). Indigo with the phase's
 * ring while live; from {@link FINAL_MS} left red with a pink ring, the digits pulsing each second where motion is
 * allowed; grey when offline, paused, ended or out of time. A `timer` that never announces its ticks (TDD §9).
 */
export function ClockCapsule(props: ClockCapsuleProps) {
  switch (props.mode) {
    case "ended":
      return <Face text={formatCountdown(0)} look="grey" />;
    case "paused": {
      if (props.pausedAt === null) return <Face text={null} look="grey" />;
      // Stood still: the time left at the pause, on the server's clock (core-ts README, "Clock inputs").
      const leftMs = remainingMs({
        deadlineMs: Date.parse(props.deadlineAt),
        clientNowMs: Date.parse(props.pausedAt),
        serverOffsetMs: 0,
      });
      return <Face text={formatCountdown(leftMs)} look="grey" />;
    }
    case "offline":
      return <Ticking deadlineAt={props.deadlineAt} serverOffsetMs={props.serverOffsetMs} />;
    case "live":
      assertPhase(props.phaseIndex);
      return (
        <Ticking
          deadlineAt={props.deadlineAt}
          serverOffsetMs={props.serverOffsetMs}
          ring={PHASE_RING[props.phaseIndex]}
        />
      );
  }
}

/** A running clock; `ring` only when live (offline is grey and has none). */
function Ticking({ deadlineAt, serverOffsetMs, ring }: Deadline & Offset & { ring?: string }) {
  const now = useNow(250);
  // `null` in the exported HTML: no time yet, so a placeholder instead of a countdown from 0.
  if (now === null) return <Face text={null} look={ring ? "live" : "grey"} ring={ring} />;
  const leftMs = remainingMs({
    deadlineMs: Date.parse(deadlineAt),
    clientNowMs: now,
    serverOffsetMs,
  });
  const look: Look = !ring || leftMs === 0 ? "grey" : leftMs <= FINAL_MS ? "final" : "live";
  return (
    <Face text={formatCountdown(leftMs)} look={look} ring={look === "live" ? ring : undefined} />
  );
}

/** What the clock shows. Memoised: three of every four ticks change nothing, so they don't touch the DOM. */
const Face = memo(function Face({
  text,
  look,
  ring,
}: {
  text: string | null;
  look: Look;
  ring?: string;
}) {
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
        {text === null ? (
          <span aria-hidden="true">{NO_TIME}</span>
        ) : (
          <span
            data-digits
            className={cx("inline-block", look === "final" && "motion-safe:animate-clock-pulse")}
          >
            {text}
          </span>
        )}
      </p>
    </div>
  );
});
