import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useNow } from "./use-now";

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

  it("starts from the current time after the ticker stopped", () => {
    const first = render(<Clock label="a" />);
    first.unmount();
    vi.setSystemTime(2_000_000);
    render(<Clock label="b" />);
    expect(shown("b")).toBe(2_000_000);
  });
});
