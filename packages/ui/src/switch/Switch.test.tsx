import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Switch } from "./Switch";

describe("Switch", () => {
  it("is a switch named by its label and described by its description", () => {
    render(
      <Switch
        label="Also remind me by SMS"
        description="Before drops you joined start"
        checked={false}
        onChange={() => {}}
      />,
    );
    const toggle = screen.getByRole("switch", { name: "Also remind me by SMS" });
    expect(toggle).toHaveAccessibleDescription("Before drops you joined start");
    expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  it("role switch toggles through onChange; the value follows the prop, not the tap", () => {
    const onChange = vi.fn();
    const { rerender } = render(<Switch label="SMS" checked={false} onChange={onChange} />);
    const toggle = screen.getByRole("switch");
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(toggle).toHaveAttribute("aria-checked", "false"); // until the caller (the server) says so
    rerender(<Switch label="SMS" checked onChange={onChange} />);
    expect(toggle).toHaveAttribute("aria-checked", "true");
    fireEvent.click(toggle);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it("saving keeps the current value, is busy and ignores taps", () => {
    const onChange = vi.fn();
    render(<Switch label="SMS" checked={false} busy onChange={onChange} />);
    const toggle = screen.getByRole("switch");
    expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(toggle).toHaveAttribute("aria-busy", "true");
    fireEvent.click(toggle);
    expect(onChange).not.toHaveBeenCalled();
  });
});
