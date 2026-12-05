"use client";

import { countdownParts } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { Fragment, memo } from "react";
import { NO_TIME } from "../../hooks/use-now";

type CountdownBoxesProps = {
  /**
   * Time left to the start, on the server's clock (the screen's core-ts `remainingMs` with the pong offset, TDD §6.3),
   * in whole ms. `null` before there is a time to count from (the exported HTML, no pong yet): the boxes' shape, never
   * a countdown from the phone's own clock.
   */
  remainingMs: number | null;
};

type Unit = "unitDays" | "unitHrs" | "unitMin" | "unitSec";

/** One box's two dashes: {@link NO_TIME}'s, so every clock's placeholder reads the same. */
const NO_DIGITS = NO_TIME.split(":")[1]!;

/**
 * The countdown to a drop's start (05-design-system §4 "CountdownBoxes"; V2 of V1's StartCountdown): days : hrs :
 * min : sec in paper boxes with indigo digits and a unit under each, the days box left out at 0 days. Display only:
 * the screen passes `remainingMs` from its one ticker, and core-ts's `countdownParts` turns it into days and a clock
 * (rounded up to the second, like every clock). A `timer` named by the whole time in words ("2 days 5 hrs 14 min
 * 30 sec") whose ticks are never announced (TDD §9); the boxes are hidden from screen readers so the time isn't read
 * twice. Units at caption size (13 px), not the board's 12: they are Amharic words too.
 */
// V3's Home cards use CounterBoxes instead (always 3 boxes, F77).
export function CountdownBoxes({ remainingMs }: CountdownBoxesProps) {
  const parts = remainingMs === null ? null : countdownParts(remainingMs);
  return <Face days={parts?.days ?? 0} clock={parts?.clock ?? null} />;
}

/** What the boxes show. Memoised on the parts: three of every four ticks change nothing, so they don't touch the DOM. */
const Face = memo(function Face({ days, clock }: { days: number; clock: string | null }) {
  const t = useT("common");
  // countdownParts's clock is `m:ss` under an hour, `h:mm:ss` from an hour or with days: cut at its colons.
  const [sec, min, hrs = "0"] = clock?.split(":").reverse() ?? [];
  const cells: { unit: Unit; value: string | null }[] = [
    ...(days > 0 ? [{ unit: "unitDays" as const, value: String(days) }] : []),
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
      className="flex items-start"
    >
      {cells.map(({ unit, value }, index) => (
        <Fragment key={unit}>
          {index > 0 ? (
            <span
              aria-hidden="true"
              className="flex h-7.5 w-s-5 items-center justify-center text-v2-title font-bold text-muted"
            >
              :
            </span>
          ) : null}
          <span aria-hidden="true" data-unit={unit} className="flex flex-col items-center">
            <span
              data-digits
              className="flex h-7.5 min-w-14 items-center justify-center rounded-sm bg-paper px-s-1 text-v2-title font-extrabold text-indigo tabular-nums inset-shadow-ring-1"
            >
              {value === null ? NO_DIGITS : value.padStart(2, "0")}
            </span>
            <span className="mt-0.5 text-caption font-semibold whitespace-nowrap text-text-3 uppercase">
              {t(unit)}
            </span>
          </span>
        </Fragment>
      ))}
    </div>
  );
});
