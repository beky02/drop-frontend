// F12e: Time to Interactive as Lighthouse computes it from an observed load (its `interactive` metric: the quiet-window
// search of lighthouse-core's computed/metrics/interactive.js), for the low-end budgets (e2e/pages.lowend.ts, e2e/room.lowend.ts). Times in
// ms from navigation start.
//
// TTI is the start of the first CPU-quiet period (no long task: > 50 ms) that holds a 5 s window and overlaps 5 s of
// network quiet (at most 2 requests in flight), after First Contentful Paint; that start is the end of the last long
// task before it, and never earlier than FCP. A load with no such window before the observation ends has no TTI yet.

export interface Span {
  start: number;
  end: number;
}

export const QUIET_WINDOW_MS = 5_000;
export const MAX_IN_FLIGHT = 2;

/** The gaps between long tasks (sorted by start), from 0 to the end of the observation. */
export function cpuQuietPeriods(longTasks: readonly Span[], end: number): Span[] {
  const tasks = [...longTasks].sort((a, b) => a.start - b.start);
  if (tasks.length === 0) return [{ start: 0, end }];
  const periods: Span[] = [{ start: 0, end: tasks[0]!.start }];
  tasks.forEach((task, i) => {
    periods.push({ start: task.end, end: i === tasks.length - 1 ? end : tasks[i + 1]!.start });
  });
  return periods;
}

/** Where at most `maxInFlight` requests are in flight; one still open (end: Infinity) is in flight to the end. */
export function networkQuietPeriods(
  requests: readonly Span[],
  end: number,
  maxInFlight = MAX_IN_FLIGHT,
): Span[] {
  // Ends before starts at the same time: a request that ends as another starts doesn't overlap it.
  const events = requests
    .flatMap((r) => [
      { at: r.start, delta: 1 },
      { at: Math.min(r.end, end), delta: -1 },
    ])
    .sort((a, b) => a.at - b.at || a.delta - b.delta);
  const periods: Span[] = [];
  let inFlight = 0;
  let quietFrom: number | null = 0;
  for (const { at, delta } of events) {
    inFlight += delta;
    if (inFlight > maxInFlight && quietFrom !== null) {
      if (at > quietFrom) periods.push({ start: quietFrom, end: at });
      quietFrom = null;
    } else if (inFlight <= maxInFlight && quietFrom === null) {
      quietFrom = at;
    }
  }
  if (quietFrom !== null && end > quietFrom) periods.push({ start: quietFrom, end });
  return periods;
}

/** Lighthouse's TTI for an observed load, or null when no quiet window came before `end`. */
export function timeToInteractive({
  fcp,
  longTasks,
  requests,
  end,
}: {
  fcp: number;
  longTasks: readonly Span[];
  requests: readonly Span[];
  end: number;
}): number | null {
  const longEnough = (p: Span) =>
    p.end > fcp + QUIET_WINDOW_MS && p.end - p.start >= QUIET_WINDOW_MS;
  const cpu = cpuQuietPeriods(longTasks, end).filter(longEnough);
  const network = networkQuietPeriods(requests, end).filter(longEnough);
  let c = 0;
  let n = 0;
  while (c < cpu.length && n < network.length) {
    const cpuPeriod = cpu[c]!;
    const networkPeriod = network[n]!;
    if (cpuPeriod.start >= networkPeriod.start) {
      // The CPU window starts later: the network's quiet must last 5 s past its start.
      if (networkPeriod.end >= cpuPeriod.start + QUIET_WINDOW_MS)
        return Math.max(cpuPeriod.start, fcp);
      n += 1;
    } else {
      // The network's quiet starts later: the CPU's must last 5 s past it.
      if (cpuPeriod.end >= networkPeriod.start + QUIET_WINDOW_MS)
        return Math.max(cpuPeriod.start, fcp);
      c += 1;
    }
  }
  return null;
}
