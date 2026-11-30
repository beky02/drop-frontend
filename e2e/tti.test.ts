// F12e: Time to Interactive as Lighthouse computes it from an observed load (its `interactive` metric), for the
// low-end budgets (e2e/pages.lowend.ts, e2e/room.lowend.ts). Times in ms from navigation start.
import { describe, expect, it } from "vitest";
import { cpuQuietPeriods, networkQuietPeriods, timeToInteractive } from "./tti";

const task = (start: number, duration: number) => ({ start, end: start + duration });
const req = (start: number, end: number) => ({ start, end });

describe("the quiet periods", () => {
  it("CPU: the gaps between long tasks, to the end of the observation", () => {
    expect(cpuQuietPeriods([], 9000)).toEqual([{ start: 0, end: 9000 }]);
    expect(cpuQuietPeriods([task(1000, 100), task(3000, 200)], 9000)).toEqual([
      { start: 0, end: 1000 },
      { start: 1100, end: 3000 },
      { start: 3200, end: 9000 },
    ]);
  });

  it("network: at most 2 requests in flight; one still open stays in flight to the end", () => {
    expect(networkQuietPeriods([], 9000)).toEqual([{ start: 0, end: 9000 }]);
    // Three at once from 1 s to 2 s: busy then, quiet before and after.
    expect(networkQuietPeriods([req(1000, 2000), req(1000, 2500), req(1500, 2000)], 9000)).toEqual([
      { start: 0, end: 1500 },
      { start: 2000, end: 9000 },
    ]);
    // A third request that never finishes keeps it busy to the end.
    expect(networkQuietPeriods([req(500, 3000), req(600, 3000), req(700, Infinity)], 9000)).toEqual(
      [
        { start: 0, end: 700 },
        { start: 3000, end: 9000 },
      ],
    );
  });
});

describe("timeToInteractive", () => {
  it("no long task and nothing in flight: FCP", () => {
    expect(timeToInteractive({ fcp: 1200, longTasks: [], requests: [], end: 7000 })).toBe(1200);
  });

  it("the end of the last long task before a 5 s quiet window", () => {
    const longTasks = [task(1500, 300), task(4000, 600), task(6000, 100)];
    expect(timeToInteractive({ fcp: 1000, longTasks, requests: [], end: 12_000 })).toBe(6100);
  });

  it("a gap shorter than 5 s isn't the window: the next one is", () => {
    const longTasks = [task(2000, 100), task(6900, 100)]; // 2.1 s → 6.9 s: 4.8 s quiet
    expect(timeToInteractive({ fcp: 1000, longTasks, requests: [], end: 13_000 })).toBe(7000);
  });

  it("a long task before FCP: FCP", () => {
    expect(
      timeToInteractive({ fcp: 2000, longTasks: [task(500, 900)], requests: [], end: 8000 }),
    ).toBe(2000);
  });

  it("the CPU window must overlap 5 s of network quiet: busy requests push it to a later CPU window", () => {
    // CPU quiet 1.1–4 s (too short), 4.1 s on; three requests in flight until 9 s.
    const longTasks = [task(1000, 100), task(4000, 100)];
    const requests = [req(800, 9000), req(900, 9000), req(1000, 9000)];
    // The CPU window from 4.1 s holds the network's quiet 9–14 s: TTI is its start, 4.1 s.
    expect(timeToInteractive({ fcp: 900, longTasks, requests, end: 15_000 })).toBe(4100);
    // Observed only to 13 s, the network's quiet hasn't lasted 5 s yet: no TTI.
    expect(timeToInteractive({ fcp: 900, longTasks, requests, end: 13_000 })).toBeNull();
  });

  it("a request that starts after the observation's end doesn't count (Lighthouse drops it; review Q9)", () => {
    // Three still in flight at the end; a fourth seen after `end` mustn't open a quiet edge at `end`, nor a period past it.
    const open = [req(1000, Infinity), req(1000, Infinity), req(1000, Infinity)];
    expect(networkQuietPeriods([...open, req(9500, 9800)], 9000)).toEqual([
      { start: 0, end: 1000 },
    ]);
  });

  it("no 5 s window before the observation ends: null", () => {
    const longTasks = [task(1000, 100), task(4000, 100), task(8000, 100)];
    expect(timeToInteractive({ fcp: 900, longTasks, requests: [], end: 12_000 })).toBeNull();
  });
});
