"use client";

// The bid bar's phase line and the `phase.soon` banner (F28a; boards.md §7.1, F1). Phases are words keyed on
// `Phase.kind` (design-spec §2.5), never on the index: a null kind (a 6–8-phase drop, 0.13.28) or a missing one (a
// deploy) → no word, only the reset clause (its first letter capital, a style: no new copy), and no red. Red for FINAL and LAST only. Every time through core-ts with the server's offset (rule 4).
import { formatCountdown, remainingMs } from "@drop/core-ts";
import type { PhaseAnnouncement, Snapshot } from "@drop/live";
import { useT } from "@drop/i18n";
import { Banner, isFinalPhase, type PhaseKind } from "@drop/ui/kit";
import { useEffect, useState } from "react";

const WORDS = {
  WARMUP: "phaseWarmup",
  HEATING: "phaseHeating",
  HOT: "phaseHot",
  FINAL: "phaseFinal",
  LAST: "phaseLast",
} as const satisfies Record<PhaseKind, string>;

/**
 * The kind of the phase at `index`: the snapshot's, else the drop's own (`GET /drops/{id}` phases: both are the
 * server's word, B26); null when neither says.
 */
export function phaseKindOf(
  snapshot: Pick<Snapshot, "phases"> | null,
  index: number | null,
  dropPhases: readonly { kind?: PhaseKind | null }[] | null = null,
): PhaseKind | null {
  if (index === null) return null;
  return snapshot?.phases[index]?.kind ?? dropPhases?.[index]?.kind ?? null;
}

/**
 * "Hot · each bid puts the clock back to 1:00" (the phase's word only when its kind is known; else the clause alone,
 * capitalised by the style), and whether it is red (FINAL and LAST only). Shared with the desktop room's pill (F106).
 */
export function usePhaseText(
  kind: PhaseKind | null,
  resetS: number,
): { text: string; red: boolean } {
  const common = useT("common");
  const t = useT("liveRoom");
  const clause = t("resets", { time: formatCountdown(resetS * 1000) });
  return {
    text: kind ? `${common(WORDS[kind])} · ${clause}` : clause,
    red: kind !== null && isFinalPhase(kind),
  };
}

/** "Hot · each bid puts the clock back to 1:00"; red for FINAL and LAST ("Last call"). */
export function PhaseLine({ kind, resetS }: { kind: PhaseKind | null; resetS: number }) {
  const { text, red } = usePhaseText(kind, resetS);
  return (
    <p
      data-phase={kind ?? undefined}
      className={`text-center text-caption font-semibold ${red ? "text-red-text" : "text-text-3"} ${kind ? "" : "first-letter:uppercase"}`}
    >
      {text}
    </p>
  );
}

/** How long the banner stays (V1's C6, review L4). */
export const PHASE_BANNER_MS = 3000;

/**
 * "Final phase in 1:00. The clock drops to 0:30." one minute before FINAL and before LAST only (F28; money-copy §3:
 * it reuses `live.phaseBanner`). The time to the phase is read once, when it shows, on the server's clock; the next
 * phase's own reset. Rendered inside the room's always-mounted live region, so each one is read once.
 */
export function PhaseBanner({
  soon,
  nextKind,
  serverOffsetMs,
}: {
  soon: PhaseAnnouncement;
  /** The kind of the phase announced (`snapshot.phases[soon.index].kind`). */
  nextKind: PhaseKind | null;
  serverOffsetMs: number;
}) {
  const t = useT("live");
  const common = useT("common");
  const [shownAt] = useState(() => Date.now());
  const [over, setOver] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOver(true), PHASE_BANNER_MS);
    return () => clearTimeout(timer);
  }, []);
  if (over || nextKind === null || !isFinalPhase(nextKind)) return null;
  const time = formatCountdown(
    remainingMs({ deadlineMs: Date.parse(soon.at), clientNowMs: shownAt, serverOffsetMs }),
  );
  // It slides in, never under reduced motion (05-design-system §6); the kit's Banner doesn't move by itself.
  return (
    <div data-phase-banner className="motion-safe:animate-banner-in">
      <Banner
        tone="warn"
        text={t("phaseBanner", {
          phase: common(WORDS[nextKind]),
          time,
          reset: formatCountdown(soon.resetS * 1000),
        })}
      />
    </div>
  );
}
