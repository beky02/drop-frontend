// longTimers()'s own test (F72, F12h review Q1), once for both auth screens' tests (F74, F12i review Q7).
import { QueryClient } from "@tanstack/react-query";
import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { longTimers } from "./long-timers";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

// F72 (F12h review Q1): the watcher misses only TanStack's cache collection, never a TanStack retry's long sleep (a
// resend added as a mutation `retry` with a long Retry-After would be one).
describe("longTimers itself", () => {
  it("sees a TanStack retry's sleep over a minute; skips only the cache collection", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: 300_000 } } });
    const timers = longTimers();
    try {
      let calls = 0;
      void client
        .getMutationCache()
        .build(client, {
          mutationFn: async () => {
            calls += 1;
            if (calls === 1) throw new Error("busy");
            return "ok";
          },
          retry: 1,
          retryDelay: 120_000,
        })
        .execute(undefined)
        .catch(() => undefined);
      await act(() => vi.advanceTimersByTimeAsync(0));
      expect(timers.seen).toContain(120_000);
      await client.prefetchQuery({ queryKey: ["unwatched"], queryFn: () => 1 }); // no observer: collected after gcTime
      expect(timers.seen).not.toContain(300_000);
    } finally {
      timers.stop();
      client.clear();
    }
  });
});
