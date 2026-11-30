import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useRetryWhenOnline } from "./use-retry-when-online";

const reload = vi.hoisted(() => vi.fn());
vi.mock("./reload", () => ({ reloadPage: reload }));

let online = true;

beforeEach(() => {
  vi.useFakeTimers();
  online = true;
  Object.defineProperty(navigator, "onLine", { configurable: true, get: () => online });
  reload.mockReset();
});

afterEach(() => {
  delete (navigator as { onLine?: boolean }).onLine;
  vi.useRealTimers();
});

describe("useRetryWhenOnline (F43, moved to lib by F43c)", () => {
  it("online: Try again reloads at once, nothing waits", () => {
    const back = vi.fn();
    const { result } = renderHook(() => useRetryWhenOnline(back));
    act(() => result.current.retry());
    expect(reload).toHaveBeenCalledTimes(1);
    expect(result.current.waiting).toBe(false);
    expect(back).not.toHaveBeenCalled();
  });

  it("offline: the tap is heard (waiting), nothing runs until `online`, then `onBack` once", () => {
    const back = vi.fn();
    const { result } = renderHook(() => useRetryWhenOnline(back));
    online = false;
    act(() => result.current.retry());
    expect(result.current.waiting).toBe(true);
    act(() => vi.advanceTimersByTime(10_000));
    expect(back).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();
    online = true;
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(back).toHaveBeenCalledTimes(1);
    expect(result.current.waiting).toBe(false);
    // Once: neither a second `online` nor the check runs it again.
    act(() => {
      window.dispatchEvent(new Event("online"));
      vi.advanceTimersByTime(5_000);
    });
    expect(back).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();
  });

  it("a WebView that never fires `online`: the 1 s check runs `onBack` once it reads online", () => {
    const back = vi.fn();
    const { result } = renderHook(() => useRetryWhenOnline(back));
    online = false;
    act(() => result.current.retry());
    act(() => vi.advanceTimersByTime(3_000));
    expect(back).not.toHaveBeenCalled();
    online = true; // no event
    act(() => vi.advanceTimersByTime(1_000));
    expect(back).toHaveBeenCalledTimes(1);
    expect(result.current.waiting).toBe(false);
  });

  it("`online` and the check in the same tick (before React commits): `onBack` still once", () => {
    const back = vi.fn();
    const { result } = renderHook(() => useRetryWhenOnline(back));
    online = false;
    act(() => result.current.retry());
    online = true;
    act(() => {
      window.dispatchEvent(new Event("online"));
      vi.advanceTimersByTime(1_000);
    });
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("no `onBack` (the room's offline screen, the client reconnects by itself): back online it only stops waiting", () => {
    const { result } = renderHook(() => useRetryWhenOnline());
    online = false;
    act(() => result.current.retry());
    online = true;
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(result.current.waiting).toBe(false);
    expect(reload).not.toHaveBeenCalled();
  });

  it("the latest `onBack` runs, not the one from the tap's render", () => {
    const first = vi.fn();
    const second = vi.fn();
    const { result, rerender } = renderHook(({ back }) => useRetryWhenOnline(back), {
      initialProps: { back: first },
    });
    online = false;
    act(() => result.current.retry());
    rerender({ back: second });
    online = true;
    act(() => {
      window.dispatchEvent(new Event("online"));
    });
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });
});
