import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Button, TAP_LATCH_MS } from "./Button";

describe("Button", () => {
  it("calls onClick on a tap and is a real button", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Pay ETB 10 & join</Button>);
    const button = screen.getByRole("button", { name: "Pay ETB 10 & join" });
    expect(button).toHaveAttribute("type", "button");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("busy: aria-busy, keeps focus, a second tap does nothing", () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Pay ETB 10 & join</Button>);
    const button = screen.getByRole("button");
    button.focus();
    fireEvent.click(button);
    rerender(
      <Button onClick={onClick} busy>
        Placing bid…
      </Button>,
    );
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled(); // a native `disabled` would drop focus to <body> mid-request
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("two taps before the caller turns busy charge once", () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Pay ETB 10 & join</Button>);
    const button = screen.getByRole("button");
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    // A caller that never turns busy (not a server action) gets taps back after the latch.
    act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("taps work again as soon as the server has answered (busy → not busy)", () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Pay</Button>);
    fireEvent.click(screen.getByRole("button"));
    rerender(
      <Button onClick={onClick} busy>
        Pay
      </Button>,
    );
    rerender(<Button onClick={onClick}>Pay</Button>);
    fireEvent.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("disabled: no click, still focusable and named", () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} disabled>
        Daily limit reached
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Daily limit reached" });
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("aria-busy");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("shows a spinner only while busy", () => {
    const { container, rerender } = render(<Button>Pay</Button>);
    expect(container.querySelector("svg")).toBeNull();
    rerender(<Button busy>Placing bid…</Button>);
    expect(container.querySelector("svg")).not.toBeNull();
  });
});
