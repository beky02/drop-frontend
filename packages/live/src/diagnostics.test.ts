// @vitest-environment jsdom
// F62: the log's switch (`?livelog=1`, remembered for the visit), its ring buffer (the last 500 entries) and the
// console accessor `window.__dropSocketLog()` / `.text()`, which loads as its own chunk once the log is made.
import { afterEach, describe, expect, it, vi } from "vitest";
import { createLiveLog, liveLogOn, type LiveLogEntry } from "./diagnostics";

const AT = Date.UTC(2026, 11, 4, 15, 0, 0);

afterEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  delete window.__dropSocketLog;
  vi.restoreAllMocks();
});

describe("F62: the switch", () => {
  it("off without ?livelog=1: nothing kept, no accessor", () => {
    window.history.replaceState(null, "", "/drop/live/?code=AB12");
    expect(liveLogOn()).toBe(false);
    expect(window.sessionStorage.length).toBe(0);
    expect(window.__dropSocketLog).toBeUndefined();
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
  it("keeps the last 500 entries", () => {
    const log = createLiveLog();
    for (let i = 0; i <= 500; i += 1) log.push({ at: AT + i, kind: "visible" });
    expect(log.entries).toHaveLength(500);
    expect(log.entries[0]!.at).toBe(AT + 1);
    expect(log.entries.at(-1)!.at).toBe(AT + 500);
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
    await vi.waitFor(() => expect(window.__dropSocketLog).toBeTypeOf("function"));
    const read = window.__dropSocketLog!();
    expect(read).toEqual(entries);
    expect(read).not.toBe(log.entries);
    expect(window.__dropSocketLog!.text().split("\n")).toEqual([
      "2026-12-04T15:00:00.000Z ticket status=200",
      "2026-12-04T15:00:00.010Z open",
      "2026-12-04T15:00:01.500Z pong rttMs=1240",
      "2026-12-04T15:00:09.000Z close cause=server-close code=1013 reason=Try again later livedMs=8990",
      "2026-12-04T15:00:09.001Z close cause=open-timeout code=4000 reason=replaced livedMs=null",
    ]);
    // Entries pushed after it loaded show too: it reads the same buffer.
    log.push({ at: AT + 9002, kind: "hidden" });
    expect(window.__dropSocketLog!()).toHaveLength(6);
  });
});
