"use client";

import { useT } from "@drop/i18n";
import { cx } from "../cx";
import { PHASE_BG, PHASE_NAMES, assertPhase } from "./phases";

export type PhaseBarProps = {
  /** The drop's number of phases (`phases.length`, 1–4). */
  count: number;
  /** The phase the drop is in (`phaseIndex`). */
  current: number;
  /** The socket is stale (C10): every segment grey. */
  offline?: boolean;
};

/**
 * The live clock's phase bar (design-spec §3): one 6 px segment per phase — past ones at 40 %, the current one wider
 * and in full colour, the next ones empty (`--c-line`); offline, all grey. An image named by the current phase; the
 * app bar's `PhaseBadge` says the same in words.
 */
export function PhaseBar({ count, current, offline = false }: PhaseBarProps) {
  assertPhase(current, count);
  const t = useT("detail");
  return (
    <div role="img" aria-label={t(PHASE_NAMES[current]!)} className="flex h-1.5 w-full gap-1">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          data-segment={i < current ? "past" : i === current ? "current" : "next"}
          className={cx(
            "h-full rounded-full",
            i === current ? "flex-[2.2]" : "flex-1",
            offline ? "bg-offline" : i > current ? "bg-line" : PHASE_BG[i],
            !offline && i < current && "opacity-40",
          )}
        />
      ))}
    </div>
  );
}
