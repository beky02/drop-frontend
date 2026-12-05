// The one watcher for long timers in the auth screens' tests (F74, F12i review Q7: it was copied in two files).
import { vi } from "vitest";

/**
 * The timers over a minute the app sets from now on, other than TanStack's cache collection (its gcTime): a resend on
 * its own after a long Retry-After would be one (review Q1). `stop()` puts setTimeout back.
 */
export function longTimers() {
  const seen: number[] = [];
  // `setTimeout` and `window.setTimeout` (the app uses both; jsdom's window isn't the global object here).
  const spies = [
    ...new Set<typeof globalThis>([globalThis, window as unknown as typeof globalThis]),
  ].map((host) => {
    const real = host.setTimeout.bind(host);
    return vi.spyOn(host, "setTimeout").mockImplementation(((
      run: () => void,
      ms?: number,
      ...rest: unknown[]
    ) => {
      // TanStack's cache collection (its `removable` module, the gcTime) only: a TanStack retry's sleep counts (F72, Q1).
      if (
        (ms ?? 0) > 60_000 &&
        !/query-core\/build\/[^/]+\/removable\./.test(new Error().stack ?? "")
      )
        seen.push(ms ?? 0);
      return real(run, ms, ...rest);
    }) as typeof setTimeout);
  });
  return { seen, stop: () => spies.forEach((spy) => spy.mockRestore()) };
}
