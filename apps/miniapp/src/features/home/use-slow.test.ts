import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SLOW_MS, useSlow } from "./use-slow";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useSlow (G1's slow-network note; review Q10)", () => {
  it("turns true after 3 s of loading, not before, and false again when loading ends", () => {
    expect(SLOW_MS).toBe(3000);
    const { result, rerender } = renderHook(({ active }) => useSlow(active), {
      initialProps: { active: true },
    });
    act(() => vi.advanceTimersByTime(2999));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
    rerender({ active: false });
    expect(result.current).toBe(false);
  });

  it("starts over when loading starts again, and never fires while idle", () => {
    const { result, rerender } = renderHook(({ active }) => useSlow(active), {
      initialProps: { active: false },
    });
    act(() => vi.advanceTimersByTime(10_000));
    expect(result.current).toBe(false);
    rerender({ active: true });
    act(() => vi.advanceTimersByTime(2999));
    expect(result.current).toBe(false);
    expect(vi.getTimerCount()).toBe(1);
  });
});
