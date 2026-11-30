// Clock and phase maths (TDD §5.1, §6.3), the same rules as drop-backend's app/core/clock.py and the golden
// clock_cases.csv / phase_cases.csv. Integer ms in and out; callers pass `now` (no clock in core-ts).
//
// `nowMs` is always **server** time: `serverNowMs({ clientNowMs: Date.now(), serverOffsetMs })` in the app.
// While a drop is PAUSED its clock stands still: pass the pause's server time (the `paused` event's `serverTime`)
// as `nowMs`, not the moving clock — `pausedTotalMs` only counts pauses that have ended.
import { assertNonNegativeInteger, assertSafeInteger } from "./guards";

/** A phase's word (the contract's `Phase.kind`, B26b): shown by kind, never used to pick a phase. */
export type PhaseKind = "WARMUP" | "HEATING" | "HOT" | "FINAL" | "LAST";

/**
 * A drop phase, as in the contract's `Phase`: from `fromS` seconds of running time, each bid resets to `resetS`
 * (10 s at the least, Last call's). The phase is always picked by `fromS`; `kind` only names it.
 */
export interface Phase {
  readonly fromS: number;
  readonly resetS: number;
  /** The contract's `kind` (0.13.28: required and nullable; null for a 6–8-phase drop, missing during a deploy). */
  readonly kind?: PhaseKind | null;
}

export interface RunningClock {
  startedAtMs: number;
  /** Time the drop has spent paused (ended pauses), excluded from its running time. */
  pausedTotalMs: number;
  /** Server time (`serverNowMs`); while paused, the pause's server time. */
  nowMs: number;
}

/** The server's clock as the client sees it: `clientNow + serverOffset` (TDD §6.3). Integer ms only. */
export function serverNowMs({
  clientNowMs,
  serverOffsetMs,
}: {
  clientNowMs: number;
  serverOffsetMs: number;
}): number {
  assertSafeInteger("clientNowMs", clientNowMs);
  assertSafeInteger("serverOffsetMs", serverOffsetMs);
  return clientNowMs + serverOffsetMs;
}

function assertPhases(phases: readonly Phase[]): void {
  if (phases.length === 0) throw new RangeError("phases must not be empty");
  phases.forEach((phase, index) => {
    assertNonNegativeInteger(`phases[${index}].fromS`, phase.fromS);
    assertNonNegativeInteger(`phases[${index}].resetS`, phase.resetS);
    if (index > 0 && phase.fromS <= phases[index - 1]!.fromS) {
      throw new RangeError("phases must be in ascending fromS order");
    }
  });
}

/** Running time: `now − startedAt − pausedTotal`. */
export function elapsedMs({ startedAtMs, pausedTotalMs, nowMs }: RunningClock): number {
  assertSafeInteger("startedAtMs", startedAtMs);
  assertNonNegativeInteger("pausedTotalMs", pausedTotalMs);
  assertSafeInteger("nowMs", nowMs);
  return nowMs - startedAtMs - pausedTotalMs;
}

/**
 * The phase a running time falls in: the last one with `elapsed ≥ fromS` (a phase starts exactly at its
 * `fromS`). Before the first phase — a negative elapsed from clock skew before the start — it is the first.
 */
export function phaseIndex(elapsed: number, phases: readonly Phase[]): number {
  assertSafeInteger("elapsedMs", elapsed);
  assertPhases(phases);
  let index = 0;
  phases.forEach((phase, i) => {
    if (elapsed >= phase.fromS * 1000) index = i;
  });
  return index;
}

/** Seconds a bid resets the clock to at this running time. */
export function resetSeconds(elapsed: number, phases: readonly Phase[]): number {
  return phases[phaseIndex(elapsed, phases)]!.resetS;
}

/**
 * The deadline after an **accepted** bid: `max(current, now + reset)`, uncapped (contract 0.13.11, ADR-020: no hard
 * stop; every drop still ends, since each player has at most `maxBids` bids). A bid never shortens the clock (even
 * right after a phase change), and in Last call it sets 0:10. It doesn't decide acceptance: a bid at or after the
 * current deadline is `TOO_LATE` (the server checks first; the practice engine must too), and is refused here with a
 * `RangeError`, as drop-backend's `new_deadline` raises.
 */
export function newDeadline(
  input: RunningClock & {
    currentDeadlineMs: number;
    phases: readonly Phase[];
  },
): { resetS: number; deadlineMs: number } {
  assertSafeInteger("currentDeadlineMs", input.currentDeadlineMs);
  const resetS = resetSeconds(elapsedMs(input), input.phases);
  // drop-backend's precondition (new_deadline raises): a bid at or after the deadline is TOO_LATE, refused before this.
  if (input.nowMs >= input.currentDeadlineMs) {
    throw new RangeError(
      "a bid at or after the deadline is TOO_LATE: refuse it before newDeadline",
    );
  }
  return { resetS, deadlineMs: Math.max(input.currentDeadlineMs, input.nowMs + resetS * 1000) };
}

/**
 * When the next phase starts, in absolute ms, while the drop runs (`startedAt + pausedTotal + next.fromS`), or
 * `null` in the last phase. A pause moves it later by the paused time.
 */
export function nextPhaseAt(input: RunningClock & { phases: readonly Phase[] }): number | null {
  const next = input.phases[phaseIndex(elapsedMs(input), input.phases) + 1];
  return next === undefined ? null : input.startedAtMs + input.pausedTotalMs + next.fromS * 1000;
}

/**
 * Time left on the server's clock, never below 0: `deadline − (clientNow + serverOffset)` (TDD §6.3), where the
 * offset is `serverTime − clientTime` from time sync, rounded to whole ms. While paused, freeze it: pass the
 * pause's server time as `clientNowMs` with offset 0.
 */
export function remainingMs({
  deadlineMs,
  clientNowMs,
  serverOffsetMs,
}: {
  deadlineMs: number;
  clientNowMs: number;
  serverOffsetMs: number;
}): number {
  assertSafeInteger("deadlineMs", deadlineMs);
  return Math.max(0, deadlineMs - serverNowMs({ clientNowMs, serverOffsetMs }));
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * `m:ss`, or `h:mm:ss` from one hour (`0:52`, `5:14:30`). Rounds **up** to the second: `0:00` only once the
 * deadline has passed (TDD §6.3), and a 30 s reset reads `0:30`, not `0:29`.
 */
export function formatCountdown(ms: number): string {
  assertSafeInteger("ms", ms);
  const totalS = ms <= 0 ? 0 : Math.ceil(ms / 1000);
  const s = totalS % 60;
  const totalM = (totalS - s) / 60;
  if (totalM < 60) return `${totalM}:${pad2(s)}`;
  const m = totalM % 60;
  const h = (totalM - m) / 60;
  return `${h}:${pad2(m)}:${pad2(s)}`;
}

const DAY_S = 86_400;

/**
 * A long countdown (G6, a break of days or months): whole `days`, and the rest as `clock` — `formatCountdown`
 * under a day (`23:59:59`, `0:42`), always `h:mm:ss` once there are days, so "6 days · 0:05:00" never reads as
 * five minutes. Rounds **up** to the second like `formatCountdown`: `{ days: 0, clock: "0:00" }` only at the end.
 */
export function countdownParts(ms: number): { days: number; clock: string } {
  assertSafeInteger("ms", ms);
  const totalS = ms <= 0 ? 0 : Math.ceil(ms / 1000);
  const restS = totalS % DAY_S;
  const days = (totalS - restS) / DAY_S;
  if (days === 0) return { days, clock: formatCountdown(restS * 1000) };
  const s = restS % 60;
  const m = ((restS - s) / 60) % 60;
  const h = (restS - s - m * 60) / 3600;
  return { days, clock: `${h}:${pad2(m)}:${pad2(s)}` };
}

/**
 * How long ago a server time was (a feed row's bid `at`, F03b): whole `minutes` and the `seconds` past them, on the
 * server's clock (`serverNowMs`). Rounds **down** ("6 s ago" until the 7th second) and never goes below zero: a time a
 * few ms ahead of our estimate of the server clock (the offset is ±150 ms) is now. Display only.
 */
export function agoParts({
  atMs,
  clientNowMs,
  serverOffsetMs,
}: {
  atMs: number;
  clientNowMs: number;
  serverOffsetMs: number;
}): { minutes: number; seconds: number } {
  assertSafeInteger("atMs", atMs);
  const sinceMs = serverNowMs({ clientNowMs, serverOffsetMs }) - atMs;
  const totalS = sinceMs <= 0 ? 0 : Math.floor(sinceMs / 1000);
  const seconds = totalS % 60;
  return { minutes: (totalS - seconds) / 60, seconds };
}
