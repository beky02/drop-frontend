"use client";

import { formatCountdown } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { memo } from "react";
import { cx } from "../../cx";
import { NO_TIME } from "../../hooks/use-now";
import { PhaseLabel, isFinalPhase, type PhaseKind } from "../phase-label/PhaseLabel";

type ClockPanelProps = {
  /** `card`: the drop card's floating panel, 30 px digits. `live`: the live room's clock, 60 px digits. */
  size: "card" | "live";
  /**
   * Time left on the server's clock (the screen's core-ts `remainingMs` with the pong offset, TDD §6.3), in whole ms.
   * `null` before there is a time to count from (the exported HTML, no pong yet): the clock's shape, never digits.
   */
  remainingMs: number | null;
  /**
   * The phase, keyed on its kind. Absent before the screen knows it (a card with no lobby value yet: signed out
   * before B21, or before the first message): no phase words, the plain panel.
   */
  phaseKind?: PhaseKind;
  /** What each bid puts the clock back to in this phase, in whole seconds (`resetS`); with `phaseKind`. */
  resetS?: number;
  /** A last value, not a live one (TDD §9): the digits dimmed, so it never looks like a running clock. */
  stale?: boolean;
};

/**
 * A drop's clock (05-design-system §4 "ClockPanel"; V2 of V1's ClockCapsule): the time left as core-ts
 * `formatCountdown` gives it (`0:47`, `1:02:05`; `0:00` only at the deadline), with the phase in words beside it on a
 * card and under it in the live room. White (card) or paper (live) with indigo digits; red with white digits in FINAL
 * and LAST only, keyed on the kind (design-spec §2 item 5). Display only: the screen passes `remainingMs` from its one
 * ticker. A `timer` named "Time left" that never announces its ticks (TDD §9).
 */
export function ClockPanel({
  size,
  remainingMs,
  phaseKind,
  resetS,
  stale = false,
}: ClockPanelProps) {
  const text = remainingMs === null ? null : formatCountdown(remainingMs);
  return <Face size={size} text={text} phaseKind={phaseKind} resetS={resetS} stale={stale} />;
}

/** What the clock shows. Memoised: three of every four ticks change nothing, so they don't touch the DOM. */
const Face = memo(function Face({
  size,
  text,
  phaseKind,
  resetS,
  stale,
}: Omit<ClockPanelProps, "remainingMs"> & { text: string | null }) {
  const t = useT("common");
  const final = phaseKind !== undefined && isFinalPhase(phaseKind);
  const phase = phaseKind !== undefined && resetS !== undefined ? { phaseKind, resetS } : null;
  const digits = (
    <p
      role="timer"
      aria-live="off"
      aria-label={t("clockLabel")}
      data-stale={stale || undefined}
      className={cx(
        size === "card" ? "text-clock-card" : "text-clock-live",
        "tabular-nums",
        final ? "text-white" : "text-indigo",
        stale ? "opacity-60" : undefined,
      )}
    >
      {text !== null ? (
        <span data-digits>{text}</span>
      ) : size === "card" ? (
        // A live card with no time to show (a guest has no ticket, or before the first message): it says it's live,
        // never a blank clock (the owner, 7 Dec 2026). The clock's line height keeps the panel's size.
        <span className="inline-flex items-center gap-s-2 align-middle text-h3">
          <span
            aria-hidden="true"
            className="size-2 rounded-pill bg-red motion-safe:animate-live-blink"
          />
          {t("liveNow")}
        </span>
      ) : (
        <span aria-hidden="true">{NO_TIME}</span>
      )}
    </p>
  );

  if (size === "card") {
    return (
      <div
        data-panel={final ? "final" : "normal"}
        className={cx(
          "flex items-center justify-between gap-s-4 rounded-v2-card px-s-5 py-s-4 shadow-float",
          final ? "bg-red" : "bg-white",
        )}
      >
        <div className="min-w-0">
          {/* The boards' "Live clock" (handoff dropCard.liveClock): shown, hidden from screen readers, which hear the
              timer's own name ("Time left"). */}
          <p
            aria-hidden="true"
            className={cx("text-caption font-semibold", final ? "text-white" : "text-text-3")}
          >
            {t("liveClock")}
          </p>
          {digits}
        </div>
        {phase ? <PhaseLabel {...phase} /> : null}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-s-2">
      <div
        data-panel={final ? "final" : "normal"}
        className={cx(
          "flex h-20 min-w-52 items-center justify-center rounded-pill px-7",
          final ? "bg-red" : "bg-paper inset-shadow-ring-1",
        )}
      >
        {digits}
      </div>
      {phase ? <PhaseLabel {...phase} look="line" /> : null}
    </div>
  );
});
