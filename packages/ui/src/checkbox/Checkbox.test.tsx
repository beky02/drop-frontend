import { useT } from "@drop/i18n";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { itRendersEachState } from "../test/states";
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

/** The join sheet's tick (V2Join); in the screen the value is the sheet's, here a tap is answered at once. */
function Adult({ initial, disabled = false }: { initial: boolean; disabled?: boolean }) {
  const t = useT("join");
  const [checked, setChecked] = useState(initial);
  return (
    <div className="rounded-lg bg-white px-4">
      <Checkbox
        label={t("sheet.consent")}
        checked={checked}
        onChange={setChecked}
        disabled={disabled}
      />
    </div>
  );
}

describe("Checkbox's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Unchecked",
      render: () => <Adult initial={false} />,
      check: (page) =>
        expect(page.querySelector('input[type="checkbox"]:not(:checked)')).not.toBeNull(),
    },
    {
      name: "Checked",
      render: () => <Adult initial />,
      check: (page) =>
        expect(
          page.querySelector('input[type="checkbox"]:checked:not([aria-disabled])'),
        ).not.toBeNull(),
    },
    {
      // Locked while the consent it belongs to is sending.
      name: "Disabled",
      render: () => <Adult initial disabled />,
      check: (page) =>
        expect(page.querySelector('input[type="checkbox"][aria-disabled="true"]')).not.toBeNull(),
    },
  ]);
});
