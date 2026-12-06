// F62: the live log's console accessor, its own chunk (loaded only once the log is on, so the first load doesn't carry
// it): `window.__dropSocketLog()` is a copy of the entries, `window.__dropSocketLog.text()` one copyable line per entry.
import type { LiveLogEntry, LiveLogReader } from "./diagnostics";

/**
 * `2026-12-04T15:00:09.000Z close cause="server-close" code=1013 reason="Try again later" livedMs=8990`: strings quoted,
 * so a server's close reason stays one field and can't start a line (review SEC1).
 */
const line = ({ at, kind, ...fields }: LiveLogEntry) =>
  [
    new Date(at).toISOString(),
    kind,
    ...Object.entries(fields).map(
      ([k, v]) => `${k}=${typeof v === "string" ? JSON.stringify(v) : v}`,
    ),
  ].join(" ");

export function expose(entries: LiveLogEntry[]) {
  const read: LiveLogReader = Object.assign(() => entries.slice(), {
    text: () => entries.map(line).join("\n"),
  });
  window.__dropSocketLog = read;
}

/** The lag meter's tick (F76, item 8): a timer due every 0.5 s; how late it fires is the tab's own lag. */
const TICK_MS = 500;
/** Ticks remembered: the last 30 s. */
const SAMPLES = 60;

/**
 * F76: the tab's own lag beside each slow pong (drop-backend's B30a: staging's 1–2.9 s pongs were delayed outside the
 * gateway, in the tab or on the path). A 0.5 s timer's drift, sampled only while the page is visible (a hidden page's
 * timers are throttled on purpose); returns the worst drift (ms) in the last `windowMs`. Runs only with the log on.
 */
export function startLagMeter(): (windowMs: number) => number {
  const samples: [at: number, lateMs: number][] = [];
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    if (document.visibilityState === "visible") {
      samples.push([now, Math.max(0, Math.round(now - last - TICK_MS))]);
      if (samples.length > SAMPLES) samples.shift();
    }
    last = now;
  }, TICK_MS);
  return (windowMs) => {
    const now = performance.now();
    // The tick still due counts too: a long task can hold the pong and the tick, and the pong may be handled first.
    const due = document.visibilityState === "visible" ? Math.round(now - last - TICK_MS) : 0;
    const since = now - windowMs;
    return Math.max(0, due, ...samples.filter(([at]) => at >= since).map(([, late]) => late));
  };
}

/**
 * F76: what the log adds to each entry as it comes: a slow pong's `lagMs` (the worst drift over its round trip and half
 * a tick), and a stale stretch's `staleMs` on the monotonic clock.
 */
export function measures(): (entry: LiveLogEntry) => LiveLogEntry {
  const lagOver = startLagMeter();
  const staleSince = new Map<string, number>();
  return (entry) => {
    if (entry.kind === "pong") return { ...entry, lagMs: lagOver(entry.rttMs + TICK_MS) };
    if (entry.kind === "stale") staleSince.set(entry.dropId, performance.now());
    const since = entry.kind === "stale-end" ? staleSince.get(entry.dropId) : undefined;
    if (since === undefined) return entry;
    staleSince.delete((entry as { dropId: string }).dropId);
    return { ...entry, staleMs: Math.round(performance.now() - since) };
  };
}
