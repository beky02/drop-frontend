// The MIX page's countdown words (F90 plan D9): the stage's chip ("6d 5h", "5h 14m", the clock under an hour) and the
// bar's ("6d 5h 14m" from a day, else the clock), from core-ts's `countdownParts` (rounded up to the second like every
// clock). What they read is the caller's: the time left on the server's clock (rule 4).
import { countdownParts } from "@drop/core-ts";

export type CountdownWords =
  | { kind: "days"; d: number; h: number; m: number }
  | { kind: "hours"; h: number; m: number }
  | { kind: "clock"; clock: string };

/**
 * The time left in whole days, hours, minutes and seconds (the "when" card's four boxes), and core-ts's clock (`m:ss`
 * under an hour, else `h:mm:ss`): cut from `countdownParts`, so it rounds as every clock does.
 */
export function split(ms: number) {
  const { days, clock } = countdownParts(ms);
  const [sec = "0", min = "0", hrs = "0"] = clock.split(":").reverse();
  return { days, hours: Number(hrs), minutes: Number(min), seconds: Number(sec), clock };
}

/** The chip on the photo: days and hours from a day, hours and minutes from an hour, else the clock. */
export function chipWords(ms: number): CountdownWords {
  const { days, hours, minutes, clock } = split(ms);
  if (days > 0) return { kind: "days", d: days, h: hours, m: minutes };
  if (hours > 0) return { kind: "hours", h: hours, m: minutes };
  return { kind: "clock", clock };
}

/** The bar beside the button: days, hours and minutes from a day, else the clock (`5:14:30`). */
export function barWords(ms: number): CountdownWords {
  const { days, hours, minutes, clock } = split(ms);
  return days > 0 ? { kind: "days", d: days, h: hours, m: minutes } : { kind: "clock", clock };
}
