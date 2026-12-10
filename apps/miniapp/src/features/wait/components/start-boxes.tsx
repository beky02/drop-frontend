"use client";

// C5's countdown to the start (boards.md §1.5, F29b D5): core-ts `remainingMs` to `startAt` with the socket's server
// offset (TDD §6.3), on the one shared `useNow(250)` ticker, cut by `countdownParts` into days and a clock. The boxes
// are the board's (56 × 44, no colons; a days box only from one day); the kit's CountdownBoxes is drawn smaller with
// colons (boards.md §4.1). Display only: nothing here decides when the drop starts (the socket's `started` does).
// Before the socket's first pong the server's clock isn't known: a quiet "Connecting…" in the boxes' place, never the
// phone's own time and never empty boxes that look broken (F107b, Answered 5).
import { countdownParts, remainingMs } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { useNow } from "@drop/ui";
import { memo } from "react";

/** What is left to the start, or null while the server's offset or the time isn't known (or the start isn't a date). */
export function useToStart(
  startAt: string,
  serverOffsetMs: number | null,
): { days: number; clock: string } | null {
  const now = useNow(250);
  const startMs = Date.parse(startAt);
  if (now === null || serverOffsetMs === null || !Number.isFinite(startMs)) return null;
  return countdownParts(
    remainingMs({
      deadlineMs: startMs,
      clientNowMs: now,
      serverOffsetMs: Math.round(serverOffsetMs),
    }),
  );
}

type Unit = "unitDays" | "unitHrs" | "unitMin" | "unitSec";

export function StartBoxes({
  startAt,
  serverOffsetMs,
  stale = false,
}: {
  startAt: string;
  serverOffsetMs: number | null;
  /** Offline (F66a): the digits dimmed by the caption colour and a lighter weight, not opacity (AA contrast, F43b). */
  stale?: boolean;
}) {
  const left = useToStart(startAt, serverOffsetMs);
  if (left === null) return <Connecting />;
  return <Boxes days={left.days} clock={left.clock} stale={stale} />;
}

/** Until the first pong: the boxes' row height, so nothing moves when the digits come. */
function Connecting() {
  const t = useT("wait");
  return (
    <p
      role="status"
      data-start-boxes="placeholder"
      className="flex min-h-[62px] items-center justify-center text-body-s font-semibold text-text-3"
    >
      {t("connecting")}
    </p>
  );
}

const Boxes = memo(function Boxes({
  days,
  clock,
  stale,
}: {
  days: number;
  clock: string;
  stale: boolean;
}) {
  const t = useT("common");
  // `m:ss` under an hour, `h:mm:ss` from an hour or with days: cut at the colons; the hours box reads 00 under an hour.
  const [sec = "0", min = "0", hrs = "0"] = clock.split(":").reverse();
  const cells: { unit: Unit; value: string }[] = [
    ...(days > 0 ? [{ unit: "unitDays" as const, value: String(days) }] : []),
    { unit: "unitHrs", value: hrs },
    { unit: "unitMin", value: min },
    { unit: "unitSec", value: sec },
  ];
  const label = cells.map(({ unit, value }) => `${Number(value)} ${t(unit)}`).join(" ");
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={label}
      data-start-boxes={clock}
      data-stale={stale ? "" : undefined}
      className="flex items-start justify-center gap-1.5"
    >
      {cells.map(({ unit, value }) => (
        <span key={unit} aria-hidden="true" className="flex flex-col items-center gap-0.5">
          <span
            data-box={unit}
            className={`flex h-11 min-w-14 items-center justify-center rounded-box bg-paper px-s-1 text-h2 tabular-nums inset-shadow-ring-1 ${stale ? "font-medium text-text-3" : "font-extrabold text-text"}`}
          >
            {value.padStart(2, "0")}
          </span>
          <span className="text-micro font-semibold whitespace-nowrap text-text-3 uppercase">
            {t(unit)}
          </span>
        </span>
      ))}
    </div>
  );
});
