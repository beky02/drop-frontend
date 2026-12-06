// @vitest-environment jsdom
// F62: the log's switch (`?livelog=1`, remembered for the visit), its ring buffer (the last 500 entries) and the
// console accessor `window.__dropSocketLog()` / `.text()`, which loads as its own chunk once the log is made.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { LiveLogEntry } from "./diagnostics";

// The log is one per page (review Q1): each test gets the module afresh.
let createLiveLog: typeof import("./diagnostics").createLiveLog;
let liveLogOn: typeof import("./diagnostics").liveLogOn;
beforeEach(async () => {
  vi.resetModules();
  ({ createLiveLog, liveLogOn } = await import("./diagnostics"));
});
/** The accessor's chunk has loaded (so no load from this test lands in the next one, review Q4). */
const accessorLoaded = () =>
  vi.waitFor(() => expect(window.__dropSocketLog).toBeTypeOf("function"));

const AT = Date.UTC(2026, 11, 4, 15, 0, 0);

afterEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  delete window.__dropSocketLog;
  vi.restoreAllMocks();
});

describe("F62: the switch", () => {
  it("off without ?livelog=1: nothing kept for the visit", () => {
    window.history.replaceState(null, "", "/drop/live/?code=AB12");
    expect(liveLogOn()).toBe(false);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("?livelog=1 on any page turns it on for the visit: still on once the URL no longer says so", () => {
    window.history.replaceState(null, "", "/drops/?livelog=1");
    expect(liveLogOn()).toBe(true);
    window.history.replaceState(null, "", "/drop/live/?code=AB12");
    expect(liveLogOn()).toBe(true);
  });

  it("only 1 turns it on (?livelog=0, ?livelog=true don't)", () => {
    for (const value of ["0", "true", ""]) {
      window.history.replaceState(null, "", `/?livelog=${value}`);
      expect(liveLogOn(), value).toBe(false);
    }
  });

  it("storage that throws (a locked-down WebView): off, never an error", () => {
    window.history.replaceState(null, "", "/?livelog=1");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(liveLogOn()).toBe(false);
  });
});

describe("F62: the ring buffer and the accessor", () => {
  it("keeps the last 500 entries", async () => {
    const log = createLiveLog();
    for (let i = 0; i <= 500; i += 1) log.push({ at: AT + i, kind: "visible" });
    expect(log.entries).toHaveLength(500);
    expect(log.entries[0]!.at).toBe(AT + 1);
    expect(log.entries.at(-1)!.at).toBe(AT + 500);
    await accessorLoaded();
  });

  it("one log per page: a second store (React's StrictMode makes it twice in development) shares it, and the accessor reads what the kept one's client writes (review Q1)", async () => {
    const kept = createLiveLog();
    const thrownAway = createLiveLog();
    expect(thrownAway).toBe(kept);
    kept.push({ at: AT, kind: "open" });
    await accessorLoaded(); // one log, so one load: nothing else lands after it (F12i Q8: no real sleep)
    expect(window.__dropSocketLog!()).toEqual([{ at: AT, kind: "open" }]);
  });

  it("window.__dropSocketLog() gives a copy of the entries, and .text() one line per entry", async () => {
    const log = createLiveLog();
    const entries: LiveLogEntry[] = [
      { at: AT, kind: "ticket", status: 200 },
      { at: AT + 10, kind: "open" },
      { at: AT + 1500, kind: "pong", rttMs: 1240 },
      {
        at: AT + 9000,
        kind: "close",
        cause: "server-close",
        code: 1013,
        reason: "Try again later",
        livedMs: 8990,
      },
      {
        at: AT + 9001,
        kind: "close",
        cause: "open-timeout",
        code: 4000,
        reason: "replaced",
        livedMs: null,
      },
    ];
    for (const entry of entries) log.push(entry);
    await accessorLoaded();
    const read = window.__dropSocketLog!();
    expect(read).toEqual(entries);
    expect(read).not.toBe(log.entries);
    expect(window.__dropSocketLog!.text().split("\n")).toEqual([
      "2026-12-04T15:00:00.000Z ticket status=200",
      "2026-12-04T15:00:00.010Z open",
      "2026-12-04T15:00:01.500Z pong rttMs=1240",
      '2026-12-04T15:00:09.000Z close cause="server-close" code=1013 reason="Try again later" livedMs=8990',
      '2026-12-04T15:00:09.001Z close cause="open-timeout" code=4000 reason="replaced" livedMs=null',
    ]);
    // A server's reason stays one quoted field: it can't start a line or fake one (review SEC1).
    log.push({
      at: AT,
      kind: "close",
      cause: "server-close",
      code: 1013,
      reason: "x\nlivedMs=1",
      livedMs: 5,
    });
    expect(window.__dropSocketLog!.text().split("\n")).toHaveLength(6);
    expect(window.__dropSocketLog!.text()).toContain('reason="x\\nlivedMs=1" livedMs=5');
    log.entries.pop();
    // Entries pushed after it loaded show too: it reads the same buffer.
    log.push({ at: AT + 9002, kind: "hidden" });
    expect(window.__dropSocketLog!()).toHaveLength(6);
  });
});

describe("F12i Q9, F76: the log's size and the tab's lag", () => {
  it("each createLiveLog(limit) sets the page log's size from then (Q9)", async () => {
    const log = createLiveLog();
    for (let i = 0; i < 5; i += 1) log.push({ at: AT + i, kind: "visible" });
    expect(createLiveLog(3)).toBe(log);
    expect(log.entries.map((entry) => entry.at)).toEqual([AT + 2, AT + 3, AT + 4]);
    log.push({ at: AT + 5, kind: "hidden" });
    expect(log.entries).toHaveLength(3);
    await accessorLoaded();
  });

  it("the lag meter: a 0.5 s timer that fires late is the tab's own lag, the worst in the window; a hidden page's throttled timers don't count", async () => {
    const { startLagMeter } = await import("./diagnostics-read");
    vi.useFakeTimers();
    try {
      let now = 0;
      vi.spyOn(performance, "now").mockImplementation(() => now);
      const lagOver = startLagMeter();
      now = 500;
      vi.advanceTimersByTime(500); // on time
      now = 1700;
      vi.advanceTimersByTime(500); // 700 ms late: a long task held the tab
      now = 2200;
      vi.advanceTimersByTime(500);
      expect(lagOver(1000)).toBe(700);
      expect(lagOver(400)).toBe(0); // only the last tick in the window
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "hidden",
      });
      now = 9000;
      vi.advanceTimersByTime(500); // a hidden page's timer, throttled on purpose
      expect(lagOver(1000)).toBe(0);
    } finally {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "visible",
      });
      vi.useRealTimers();
    }
  });

  it("the log's measures: a stale stretch's length on the monotonic clock, per drop; an end it didn't see begin stays as it came", async () => {
    const { measures } = await import("./diagnostics-read");
    vi.useFakeTimers();
    try {
      let now = 1000;
      vi.spyOn(performance, "now").mockImplementation(() => now);
      const measure = measures();
      expect(measure({ at: AT, kind: "stale", dropId: "a" })).toEqual({
        at: AT,
        kind: "stale",
        dropId: "a",
      });
      now = 1400;
      measure({ at: AT, kind: "stale", dropId: "b" });
      now = 4200;
      expect(measure({ at: AT, kind: "stale-end", dropId: "a" })).toMatchObject({ staleMs: 3200 });
      expect(measure({ at: AT, kind: "stale-end", dropId: "b" })).toMatchObject({ staleMs: 2800 });
      expect(measure({ at: AT, kind: "stale-end", dropId: "a" })).toEqual({
        at: AT,
        kind: "stale-end",
        dropId: "a",
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a slow pong's lagMs is the worst drift over its round trip and half a tick, the tick still due included (review Q3, Q7)", async () => {
    const { measures } = await import("./diagnostics-read");
    vi.useFakeTimers();
    try {
      let now = 0;
      vi.spyOn(performance, "now").mockImplementation(() => now);
      const measure = measures();
      now = 1300;
      vi.advanceTimersByTime(500); // 800 ms late, 1.3 s ago by the pong below
      for (const at of [1800, 2300, 2800]) {
        now = at;
        vi.advanceTimersByTime(500); // on time
      }
      now = 2900;
      // A 1.2 s round trip: the window is 1.7 s back, to 1200, so the 800 ms tick (at 1300) counts.
      expect(measure({ at: AT, kind: "pong", rttMs: 1200 })).toMatchObject({ lagMs: 800 });
      // A 0.2 s one: only the on-time ticks are in its window.
      expect(measure({ at: AT, kind: "pong", rttMs: 200 })).toMatchObject({ lagMs: 0 });
      // A long task holds the tick that was due at 3300: handled at 4400, the pong first sees 600 ms of it.
      now = 3900;
      expect(measure({ at: AT, kind: "pong", rttMs: 200 })).toMatchObject({ lagMs: 600 });
    } finally {
      vi.useRealTimers();
    }
  });

  it("a slow pong gets the tab's lag beside it once the meter has loaded; other entries don't", async () => {
    const log = createLiveLog();
    await accessorLoaded();
    log.push({ at: AT, kind: "pong", rttMs: 1500 });
    log.push({ at: AT, kind: "open" });
    expect(log.entries[0]).toMatchObject({ kind: "pong", rttMs: 1500, lagMs: expect.any(Number) });
    expect(log.entries[1]).toEqual({ at: AT, kind: "open" });
  });
});
