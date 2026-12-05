"use client";

import { countdownParts } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { memo } from "react";
import { NO_TIME } from "../../hooks/use-now";

type Unit = "unitDays" | "unitHrs" | "unitMin" | "unitSec";

/** One box's two dashes: {@link NO_TIME}'s, so every clock's placeholder reads the same. */
const NO_DIGITS = NO_TIME.split(":")[1]!;

/**
 * Not V2's CountdownBoxes (Detail and Drops: up to 4 boxes, uppercase units, colons between).
 *
 * V3's counter on the Home cards (docs/drop-handoff-v3/FRONTEND.md §5.4; F77): 3 boxes, days · hrs · min while a day or
 * more is left, else hrs · min · sec, two digits each. Display only: the card passes `remainingMs` from the one ticker
 * on the server's clock (core-ts `remainingMs` with the pong offset), and core-ts's `countdownParts` splits it (rounded
 * up to the second, like every clock). A `timer` named by the time in words, never announced (TDD §9); the boxes are
 * hidden from screen readers. `null` before there is a time to count from: the boxes' shape, never a countdown.
 */
export function CounterBoxes({ remainingMs }: { remainingMs: number | null }) {
  const parts = remainingMs === null ? null : countdownParts(remainingMs);
  return <Face days={parts?.days ?? 0} clock={parts?.clock ?? null} />;
}

/** Memoised on the parts: the shared ticker runs four times a second, so three of every four ticks touch nothing. */
const Face = memo(function Face({ days, clock }: { days: number; clock: string | null }) {
  const t = useT("common");
  // countdownParts's clock is `m:ss` under an hour, `h:mm:ss` from an hour or with days: cut at its colons.
  const [sec, min, hrs = "0"] = clock?.split(":").reverse() ?? [];
  const cells: { unit: Unit; value: string | null }[] =
    days > 0
      ? [
          { unit: "unitDays", value: String(days) },
          { unit: "unitHrs", value: hrs },
          { unit: "unitMin", value: min ?? null },
        ]
      : [
          { unit: "unitHrs", value: clock === null ? null : hrs },
          { unit: "unitMin", value: min ?? null },
          { unit: "unitSec", value: sec ?? null },
        ];
  const label =
    clock === null
      ? undefined
      : cells.map(({ unit, value }) => `${Number(value)} ${t(unit)}`).join(" ");
  return (
    <div
      role="timer"
      aria-live="off"
      aria-label={label}
      data-countdown={clock === null ? "placeholder" : undefined}
      className="flex items-start gap-s-2"
    >
      {cells.map(({ unit, value }) => (
        <span
          key={unit}
          aria-hidden="true"
          data-unit={unit}
          className="flex flex-col items-center rounded-md bg-paper px-s-3 py-s-1"
        >
          <span data-digits className="text-v2-body font-extrabold text-indigo tabular-nums">
            {value === null ? NO_DIGITS : value.padStart(2, "0")}
          </span>
          <span className="text-micro whitespace-nowrap text-text-3">{t(unit)}</span>
        </span>
      ))}
    </div>
  );
});
