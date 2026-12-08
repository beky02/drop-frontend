import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DESKTOP_QUERY, useDesktop } from "./use-desktop";

const original = window.matchMedia;
afterEach(() => {
  window.matchMedia = original;
});

/** A window whose width can change: the query answers by it, and a change tells the listeners. */
function windowAt(width: number) {
  const listeners = new Set<() => void>();
  const state = { width };
  window.matchMedia = ((media: string) => ({
    get matches() {
      return media === DESKTOP_QUERY && state.width >= 1024;
    },
    media,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  })) as unknown as typeof window.matchMedia;
  return {
    resize(to: number) {
      state.width = to;
      for (const listener of listeners) listener();
    },
    listeners,
  };
}

describe("useDesktop (F93)", () => {
  it("Tailwind's lg, 64rem: the shell's and the sign-in modal's breakpoint", () => {
    expect(DESKTOP_QUERY).toBe("(width >= 64rem)");
  });

  it("follows the window across 1024 px, and stops listening when unmounted", () => {
    const win = windowAt(1023);
    const { result, unmount } = renderHook(() => useDesktop());
    expect(result.current).toBe(false);
    act(() => win.resize(1024));
    expect(result.current).toBe(true);
    act(() => win.resize(800));
    expect(result.current).toBe(false);
    unmount();
    expect(win.listeners.size).toBe(0);
  });

  it("no matchMedia: the phone", () => {
    window.matchMedia = undefined as unknown as typeof window.matchMedia; // a browser without it
    const { result } = renderHook(() => useDesktop());
    expect(result.current).toBe(false);
  });
});
