// Clock and phase maths (TDD §5.1, §6.3), the same rules as drop-backend's app/core/clock.py and the golden
// clock_cases.csv / phase_cases.csv. Integer ms in and out; callers pass `now` (no clock in core-ts).
//
// `nowMs` is always **server** time: `serverNowMs({ clientNowMs: Date.now(), serverOffsetMs })` in the app.
// While a drop is PAUSED its clock stands still: pass the pause's server time (the `paused` event's `serverTime`)
// as `nowMs`, not the moving clock — `pausedTotalMs` only counts pauses that have ended.
import { assertNonNegativeInteger, assertSafeInteger } from "./guards";

/** A drop phase, as in the contract's `Phase`: from `fromS` seconds of running time, each bid resets to `resetS`. */
export interface Phase {
  readonly fromS: number;
  readonly resetS: number;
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

/** The safety stop: `startedAt + pausedTotal + maxDuration`. Pauses push it later. */
export function hardStop({
  startedAtMs,
  pausedTotalMs,
  maxDurationS,
}: {
  startedAtMs: number;
  pausedTotalMs: number;
  maxDurationS: number;
}): number {
  assertSafeInteger("startedAtMs", startedAtMs);
  assertNonNegativeInteger("pausedTotalMs", pausedTotalMs);
  assertNonNegativeInteger("maxDurationS", maxDurationS);
  return startedAtMs + pausedTotalMs + maxDurationS * 1000;
}

/**
 * The deadline after an **accepted** bid: `min(max(current, now + reset), hardStop)`. A bid never shortens the
 * clock (even right after a phase change) and never runs past the safety stop. It doesn't decide acceptance: a bid
 * at or after the current deadline is `TOO_LATE` (the server checks first; the practice engine must too).
 */
export function newDeadline(
  input: RunningClock & {
    currentDeadlineMs: number;
    phases: readonly Phase[];
    maxDurationS: number;
  },
): { resetS: number; deadlineMs: number } {
  assertSafeInteger("currentDeadlineMs", input.currentDeadlineMs);
  const resetS = resetSeconds(elapsedMs(input), input.phases);
  const deadlineMs = Math.min(
    Math.max(input.currentDeadlineMs, input.nowMs + resetS * 1000),
    hardStop(input),
  );
  return { resetS, deadlineMs };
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
