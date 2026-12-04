// @vitest-environment jsdom
// F75 R7: the read log's switch (`?readlog=1`, remembered for the visit) and its recorder: each read's key, how many
// screens hold it and what started it, read with `window.__dropReadLog()` / `.text()`.
import { QueryClient, QueryObserver, focusManager } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readLogOn } from "./read-log";
import { recordReads } from "./read-log-record";

afterEach(() => {
  window.sessionStorage.clear();
  window.history.replaceState(null, "", "/");
  delete window.__dropReadLog;
  vi.useRealTimers();
});

describe("F75 R7: the switch", () => {
  it("off without ?readlog=1; ?readlog=1 turns it on for the visit, still on once the URL no longer says so", () => {
    window.history.replaceState(null, "", "/drop/live/?code=AB12");
    expect(readLogOn()).toBe(false);
    window.history.replaceState(null, "", "/drops/?readlog=1");
    expect(readLogOn()).toBe(true);
    window.history.replaceState(null, "", "/drop/live/?code=AB12");
    expect(readLogOn()).toBe(true);
  });

  it("storage that throws (a locked-down WebView): off, never an error", () => {
    window.history.replaceState(null, "", "/?readlog=1");
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    expect(readLogOn()).toBe(false);
  });
});

describe("F75 R7: the recorder", () => {
  let client: QueryClient;
  beforeEach(() => {
    vi.useFakeTimers();
    client = new QueryClient();
    client.mount(); // focus and the network, as QueryClientProvider does
  });
  afterEach(() => client.unmount());

  const watch = (queryKey: readonly unknown[], extra: object = {}) =>
    new QueryObserver(client, {
      queryKey,
      queryFn: () => Promise.resolve({ ok: true }),
      ...extra,
    }).subscribe(() => {});

  it("each read's cause, screens and key: first, mount, invalidated, focus, interval, refetch; never its data", async () => {
    recordReads(client);
    const stop = watch(["wallet"]); // first
    await vi.advanceTimersByTimeAsync(100);
    const second = watch(["wallet"], { staleTime: 0 }); // a second screen mounts on a stale read
    await vi.advanceTimersByTimeAsync(100);
    void client.invalidateQueries({ queryKey: ["wallet"] }); // invalidated
    await vi.advanceTimersByTimeAsync(100);
    focusManager.setFocused(false);
    focusManager.setFocused(true); // focus
    await vi.advanceTimersByTimeAsync(100);
    const polled = watch(["result", "d1", true], { refetchInterval: 3_000 });
    await vi.advanceTimersByTimeAsync(3_050); // first, then interval
    void client.refetchQueries({ queryKey: ["wallet"] }); // refetch
    await vi.advanceTimersByTimeAsync(100);
    const log = window.__dropReadLog!();
    expect(log.map(({ cause, screens, key }) => [cause, screens, key])).toEqual([
      ["first", 1, '["wallet"]'],
      ["mount", 2, '["wallet"]'],
      ["invalidated", 2, '["wallet"]'],
      ["focus", 2, '["wallet"]'],
      ["first", 1, '["result","d1",true]'],
      ["interval", 1, '["result","d1",true]'],
      ["refetch", 2, '["wallet"]'],
    ]);
    expect(JSON.stringify(log)).not.toContain("ok");
    expect(window.__dropReadLog!.text().split("\n")[0]).toMatch(
      /^\d{4}-\d\d-\d\dT[\d:.]+Z first screens=1 \["wallet"\]$/,
    );
    for (const unsubscribe of [stop, second, polled]) unsubscribe();
  });

  it("a run of digits someone typed (a phone number in a search) is hidden; one recorder per client", async () => {
    recordReads(client);
    recordReads(client); // React's StrictMode, in development
    const stops = ["0911234567", "0911 234 567", "+251-911-234-567", "(0911) 23.45.67"].map((q) =>
      watch(["wallet", "ledger", null, q]),
    );
    const kept = watch(["wallet", "ledger", "BID", "DR-7K2Q9 4"]); // a code and a short number stay
    await vi.advanceTimersByTimeAsync(100);
    expect(window.__dropReadLog!().map(({ key }) => key)).toEqual([
      '["wallet","ledger",null,"…"]',
      '["wallet","ledger",null,"…"]',
      '["wallet","ledger",null,"…"]',
      '["wallet","ledger",null,"…"]',
      '["wallet","ledger","BID","DR-7K2Q9 4"]',
    ]);
    for (const stop of [...stops, kept]) stop();
  });
});
