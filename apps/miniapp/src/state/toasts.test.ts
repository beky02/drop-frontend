import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TOAST_MS, useToasts } from "./toasts";

beforeEach(() => {
  vi.useFakeTimers();
  useToasts.setState(useToasts.getInitialState(), true);
});
afterEach(() => vi.useRealTimers());

const shown = () => useToasts.getState().toasts;

describe("the toasts store (F24b, ADR-F11)", () => {
  it("push adds a toast with its own id, in order", () => {
    const first = useToasts.getState().push({ title: "You're in", tone: "success" });
    const second = useToasts
      .getState()
      .push({ title: "Reconnecting…", body: "Hold on", tone: "warn" });
    expect(first).not.toBe(second);
    expect(shown()).toEqual([
      { id: first, title: "You're in", tone: "success" },
      { id: second, title: "Reconnecting…", body: "Hold on", tone: "warn" },
    ]);
  });

  it("hides each toast 4 s after it was pushed", () => {
    useToasts.getState().push({ title: "One" });
    act(() => vi.advanceTimersByTime(2000));
    useToasts.getState().push({ title: "Two" });
    act(() => vi.advanceTimersByTime(TOAST_MS - 2000 - 1));
    expect(shown().map((t) => t.title)).toEqual(["One", "Two"]);
    act(() => vi.advanceTimersByTime(1));
    expect(shown().map((t) => t.title)).toEqual(["Two"]);
    act(() => vi.advanceTimersByTime(2000));
    expect(shown()).toEqual([]);
    expect(TOAST_MS).toBe(4000);
  });

  it("dismiss removes that toast now, and its timer later is harmless", () => {
    const id = useToasts.getState().push({ title: "One" });
    useToasts.getState().push({ title: "Two" });
    useToasts.getState().dismiss(id);
    expect(shown().map((t) => t.title)).toEqual(["Two"]);
    act(() => vi.advanceTimersByTime(TOAST_MS));
    expect(shown()).toEqual([]);
  });

  it("holds no copy of server data: only what a toast shows", () => {
    useToasts.getState().push({ title: "One" });
    expect(Object.keys(useToasts.getState()).sort()).toEqual(["dismiss", "push", "toasts"]);
  });
});
