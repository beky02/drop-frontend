import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Checkbox } from "./Checkbox";

describe("Checkbox", () => {
  it("is a checkbox named by its label, and the whole row is the target", () => {
    const onChange = vi.fn();
    render(<Checkbox label="I'm 18 or older" checked={false} onChange={onChange} />);
    const box = screen.getByRole("checkbox", { name: "I'm 18 or older" });
    expect(box).not.toBeChecked();
    fireEvent.click(screen.getByText("I'm 18 or older"));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it("the value follows the prop, not the tap", () => {
    const onChange = vi.fn();
    const { rerender } = render(<Checkbox label="18+" checked={false} onChange={onChange} />);
    const box = screen.getByRole("checkbox");
    fireEvent.click(box);
    expect(onChange).toHaveBeenCalledWith(true);
    expect(box).not.toBeChecked(); // until the caller says so
    rerender(<Checkbox label="18+" checked onChange={onChange} />);
    expect(box).toBeChecked();
    fireEvent.click(box);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it("disabled keeps its value and focus and ignores taps", () => {
    const onChange = vi.fn();
    render(<Checkbox label="18+" checked disabled onChange={onChange} />);
    const box = screen.getByRole("checkbox");
    expect(box).toHaveAttribute("aria-disabled", "true");
    expect(box).toBeEnabled(); // focusable: not the `disabled` attribute
    box.focus();
    fireEvent.click(box);
    expect(onChange).not.toHaveBeenCalled();
    expect(box).toBeChecked();
    expect(box).toHaveFocus();
  });
});
