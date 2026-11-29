import { useT } from "@drop/i18n";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { itRendersEachState } from "../test/states";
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

/** In a screen the value comes back from the server; here a tap is answered at once. */
function Reminders({ initial, busy = false }: { initial: boolean; busy?: boolean }) {
  const t = useT("settings");
  const [checked, setChecked] = useState(initial);
  return (
    <div className="rounded-card bg-white px-4">
      <Switch
        label={t("alerts")}
        description={t("alertsSub")}
        checked={checked}
        onChange={setChecked}
        busy={busy}
      />
    </div>
  );
}

describe("Switch's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Off",
      render: () => <Reminders initial={false} />,
      check: (page) =>
        expect(
          page.querySelector('[role="switch"][aria-checked="false"]:not([aria-busy])'),
        ).not.toBeNull(),
    },
    {
      name: "On",
      render: () => <Reminders initial />,
      check: (page) =>
        expect(page.querySelector('[role="switch"][aria-checked="true"]')).not.toBeNull(),
    },
    {
      name: "Saving",
      render: () => <Reminders initial={false} busy />,
      check: (page) =>
        expect(page.querySelector('[role="switch"][aria-busy="true"]')).not.toBeNull(),
    },
  ]);
});
