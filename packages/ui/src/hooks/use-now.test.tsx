import { act, render, screen } from "@testing-library/react";
import { Component, Profiler, StrictMode, useLayoutEffect, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useNow, useNowSelect } from "./use-now";

function Clock({ label, intervalMs = 250 }: { label: string; intervalMs?: number }) {
  return <p data-testid={label}>{useNow(intervalMs)}</p>;
}
const shown = (label: string) => Number(screen.getByTestId(label).textContent);

describe("useNow", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 1_000_000 });
  });

  it("subscribers share one interval and it stops with the last", () => {
    const set = vi.spyOn(globalThis, "setInterval");
    const clear = vi.spyOn(globalThis, "clearInterval");
    const a = render(<Clock label="a" />);
    const b = render(<Clock label="b" />);
    expect(set).toHaveBeenCalledTimes(1);
    expect(set).toHaveBeenCalledWith(expect.any(Function), 250);

    a.unmount();
    expect(clear).not.toHaveBeenCalled();
    b.unmount();
    expect(clear).toHaveBeenCalledTimes(1);
  });

  it("every subscriber sees the same time, every interval", () => {
    render(<Clock label="a" />);
    render(<Clock label="b" />);
    expect(shown("a")).toBe(1_000_000);
    act(() => vi.advanceTimersByTime(250));
    expect(shown("a")).toBe(1_000_250);
    expect(shown("b")).toBe(1_000_250);
    act(() => vi.advanceTimersByTime(749));
    expect(shown("a")).toBe(1_000_750);
  });

  it("a different interval gets its own ticker", () => {
    const set = vi.spyOn(globalThis, "setInterval");
    render(<Clock label="fast" />);
    render(<Clock label="slow" intervalMs={1000} />);
    expect(set).toHaveBeenCalledTimes(2);
    act(() => vi.advanceTimersByTime(500));
    expect(shown("fast")).toBe(1_000_500);
    expect(shown("slow")).toBe(1_000_000);
  });

  it("is null in the exported HTML (the server snapshot), never a 0 a clock would count from", () => {
    function Raw() {
      const now = useNow(250);
      return <p>{now === null ? "null" : String(now)}</p>;
    }
    expect(renderToString(<Raw />)).toBe("<p>null</p>");
    render(<Raw />);
    expect(screen.getByText("1000000")).toBeTruthy();
  });

  it("starts from the current time after the ticker stopped", () => {
    const first = render(<Clock label="a" />);
    first.unmount();
    vi.setSystemTime(2_000_000);
    render(<Clock label="b" />);
    expect(shown("b")).toBe(2_000_000);
  });

  describe("lifecycle", () => {
    let hidden = false;
    beforeEach(() => {
      hidden = false;
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => (hidden ? "hidden" : "visible"),
      });
    });
    afterEach(() => {
      delete (document as { visibilityState?: unknown }).visibilityState;
    });
    const setHidden = (value: boolean) => {
      hidden = value;
      act(() => {
        document.dispatchEvent(new Event("visibilitychange"));
      });
    };

    it("a render that was thrown away doesn't leave an old time for the next clock", () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
        override state = { failed: false };
        static getDerivedStateFromError() {
          return { failed: true };
        }
        override render() {
          return this.state.failed ? null : this.props.children;
        }
      }
      function Doomed(): ReactNode {
        useNow(250);
        throw new Error("abandoned render");
      }
      render(
        <Boundary>
          <Doomed />
        </Boundary>,
      );
      vi.setSystemTime(1_030_000); // 30 s later, nothing subscribed meanwhile
      const seen: (number | null)[] = [];
      function Probe() {
        const now = useNow(250);
        seen.push(now);
        return null;
      }
      render(<Probe />);
      expect(seen[0]).toBe(1_030_000); // the first painted frame is already right
    });

    it("pauses while the page is hidden and catches up the moment it is visible", () => {
      render(<Clock label="a" />);
      expect(vi.getTimerCount()).toBe(1);
      setHidden(true);
      expect(vi.getTimerCount()).toBe(0); // no wakeups in the background
      act(() => vi.advanceTimersByTime(30_000));
      expect(shown("a")).toBe(1_000_000);
      setHidden(false);
      expect(shown("a")).toBe(1_030_000); // not a stale pre-background time
      expect(vi.getTimerCount()).toBe(1);
      act(() => vi.advanceTimersByTime(250));
      expect(shown("a")).toBe(1_030_250);
    });

    it("a clock mounted while the page is hidden waits for it to be visible", () => {
      hidden = true;
      render(<Clock label="a" />);
      expect(vi.getTimerCount()).toBe(0);
      setHidden(false);
      expect(vi.getTimerCount()).toBe(1);
    });

    it("StrictMode's rehearsal leaves exactly one interval, and none after unmount", () => {
      const { unmount } = render(
        <StrictMode>
          <Clock label="a" />
          <Clock label="b" />
        </StrictMode>,
      );
      expect(vi.getTimerCount()).toBe(1);
      act(() => vi.advanceTimersByTime(250));
      expect(shown("a")).toBe(1_000_250);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });

    it("a mounted clock that changes interval moves to the other ticker", () => {
      const { rerender, unmount } = render(<Clock label="a" />);
      rerender(<Clock label="a" intervalMs={1000} />);
      expect(vi.getTimerCount()).toBe(1);
      act(() => vi.advanceTimersByTime(1000));
      expect(shown("a")).toBe(1_001_000);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });

    it("refuses an interval that isn't a positive whole number of ms", () => {
      vi.spyOn(console, "error").mockImplementation(() => {});
      expect(() => render(<Clock label="a" intervalMs={0} />)).toThrow(RangeError);
      expect(() => render(<Clock label="b" intervalMs={Number.NaN} />)).toThrow(RangeError);
    });
  });
});

describe("useNowSelect (F55)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: 1_000_000 });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  /** "Passed" for a deadline. */
  function Passed({ deadline }: { deadline: number }) {
    const passed = useNowSelect(250, (now) => now !== null && now >= deadline);
    return <p data-testid="passed">{String(passed)}</p>;
  }

  it("re-renders only when the value flips, not every tick, on the same ticker", () => {
    const set = vi.spyOn(globalThis, "setInterval");
    const renders = { count: 0 };
    // Its commits, counted by a Profiler around it alone (the clock beside it commits every tick).
    render(
      <>
        <Clock label="clock" />
        <Profiler id="passed" onRender={() => void (renders.count += 1)}>
          <Passed deadline={1_002_000} />
        </Profiler>
      </>,
    );
    expect(set).toHaveBeenCalledTimes(1); // one ticker for both
    const first = renders.count;
    act(() => vi.advanceTimersByTime(1_750));
    expect(screen.getByTestId("passed").textContent).toBe("false");
    expect(renders.count).toBe(first);
    act(() => vi.advanceTimersByTime(250));
    expect(screen.getByTestId("passed").textContent).toBe("true");
    expect(renders.count).toBe(first + 1);
  });

  it("is right in the render that brings new inputs: a new deadline already passed reads true at once", () => {
    // Every committed value, logged after each commit: one render behind (an effect correcting it) would log a false.
    const log: boolean[] = [];
    function Logged({ deadline }: { deadline: number }) {
      const passed = useNowSelect(250, (now) => now !== null && now >= deadline);
      useLayoutEffect(() => void log.push(passed));
      return <p data-testid="passed">{String(passed)}</p>;
    }
    const view = render(<Logged deadline={1_005_000} />);
    act(() => vi.advanceTimersByTime(1_000));
    expect(screen.getByTestId("passed").textContent).toBe("false");
    const before = log.length;
    view.rerender(<Logged deadline={1_000_500} />);
    expect(log.slice(before)).toEqual([true]);
    expect(screen.getByTestId("passed").textContent).toBe("true");
  });

  it("is select(null) in the exported HTML", () => {
    function Raw() {
      return <p>{useNowSelect(250, (now) => (now === null ? "none" : "time"))}</p>;
    }
    expect(renderToString(<Raw />)).toBe("<p>none</p>");
  });
});
