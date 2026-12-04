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
    await accessorLoaded();
    await new Promise((resolve) => setTimeout(resolve, 20)); // every load started has landed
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
