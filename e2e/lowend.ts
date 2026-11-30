// F12e: the low-end profile for the budgets (F12, F12b): 4× CPU, slow 3G, 360 × 800, through Chrome's DevTools
// protocol (no Lighthouse dependency). TTI is Lighthouse's observed one (e2e/tti.ts); the room's input-to-spinner is
// the tap's pointerdown to the first frame after the Bid button turns busy. Used by e2e/pages.lowend.ts (the live build
// on drop-backend) and e2e/room.lowend.ts (the mock build's room).
import type { Page, Request, TestInfo } from "@playwright/test";
import { timeToInteractive, type Span } from "./tti";

export const CPU_SLOWDOWN = 4;
/** Budgets (F12): TTI under 4 s; the room's input-to-spinner under 100 ms. */
export const TTI_BUDGET_MS = 4_000;
export const SPINNER_BUDGET_MS = 100;

/** Throughput in bytes per second, as the DevTools protocol takes it. */
export const PROFILES = {
  // DevTools' own "Slow 3G" preset: 2,000 ms of latency, 400 kbit/s each way (500 kbit/s × 0.8).
  "slow-3g": { label: "Slow 3G (DevTools)", latency: 2_000, down: 50_000, up: 50_000 },
  // Lighthouse's mobile default (mobileSlow4G) as it throttles through DevTools: requestLatencyMs 150 × 3.75,
  // downloadThroughputKbps 1638.4 × 0.9, uploadThroughputKbps 750 × 0.9, sent to CDP as kbps × 1024 / 8 (review Q3).
  "lighthouse-mobile": {
    label: "Lighthouse mobile",
    latency: 150 * 3.75,
    down: (1638.4 * 0.9 * 1024) / 8,
    up: (750 * 0.9 * 1024) / 8,
  },
} as const;
export type Profile = keyof typeof PROFILES;
/** The profile whose numbers are held to the budget (F12's "slow 3G"); the other is recorded beside it. */
export const BUDGET_PROFILE: Profile = "slow-3g";
export const RUNS = Number(process.env.BUDGET_RUNS ?? 3);

/** 4× CPU and the network profile on this page (its own CDP session). */
export async function throttle(page: Page, profile: Profile) {
  const cdp = await page.context().newCDPSession(page);
  const { latency, down, up } = PROFILES[profile];
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency,
    downloadThroughput: down,
    uploadThroughput: up,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: CPU_SLOWDOWN });
  return cdp;
}

/**
 * Starts recording before the page's first script: its long tasks (the page's own PerformanceObserver) and every
 * request (Playwright's, so one still open counts as in flight). Await it before `goto`; `measure()` reads them.
 */
export async function observe(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __lowend: { longTasks: { start: number; end: number }[] } };
    w.__lowend = { longTasks: [] };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries())
        w.__lowend.longTasks.push({
          start: entry.startTime,
          end: entry.startTime + entry.duration,
        });
    }).observe({ type: "longtask", buffered: true });
  });
  const requests = new Map<Request, { startEpoch: number; end: number | null }>();
  const ignored = (r: Request) => /^(data|blob|chrome-extension):/.test(r.url());
  page.on("request", (r) => {
    if (!ignored(r)) requests.set(r, { startEpoch: Date.now(), end: null });
  });
  const done = (r: Request) => {
    const entry = requests.get(r);
    if (entry && entry.end === null) entry.end = Date.now();
  };
  page.on("requestfinished", done);
  page.on("requestfailed", done);

  /** Polls until Lighthouse's TTI is found (its 5 s quiet window has passed) or `timeoutMs`. */
  return async function measure(
    timeoutMs = 60_000,
  ): Promise<{ tti: number | null; fcp: number | null }> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const page_ = await page.evaluate(() => ({
        origin: performance.timeOrigin,
        now: performance.now(),
        fcp: performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? null,
        longTasks: (window as unknown as { __lowend: { longTasks: Span[] } }).__lowend.longTasks,
      }));
      if (page_.fcp !== null) {
        // Playwright's clock is Node's: one epoch, then the page's own origin.
        const spans: Span[] = [...requests.values()].map(({ startEpoch, end }) => ({
          start: startEpoch - page_.origin,
          end: end === null ? Infinity : end - page_.origin,
        }));
        const tti = timeToInteractive({
          fcp: page_.fcp,
          longTasks: page_.longTasks,
          requests: spans,
          end: page_.now,
        });
        if (tti !== null) return { tti, fcp: page_.fcp };
      }
      if (Date.now() > deadline) return { tti: null, fcp: page_.fcp };
      await page.waitForTimeout(1_000);
    }
  };
}

export const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
};

/** One line per page and profile for report.md, and the run's annotation. */
export function record(
  testInfo: TestInfo,
  name: string,
  profile: Profile,
  runs: { tti: number | null; fcp: number | null }[],
) {
  const ttis = runs.map((r) => r.tti);
  const found = ttis.filter((t): t is number => t !== null);
  const line =
    `${name} · ${PROFILES[profile].label} · 4× CPU: TTI median ` +
    `${found.length === runs.length ? `${Math.round(median(found))} ms` : "none (no quiet window)"} ` +
    `(runs ${ttis.map((t) => (t === null ? "—" : Math.round(t))).join(", ")}; FCP median ` +
    `${Math.round(median(runs.map((r) => r.fcp ?? NaN)))} ms)`;
  console.log(line);
  testInfo.annotations.push({ type: "budget", description: line });
  return found.length === runs.length ? median(found) : null;
}
