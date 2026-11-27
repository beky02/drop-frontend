import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { FilterChips, type FilterChipOption } from "./FilterChips";

const OPTIONS: FilterChipOption[] = [
  { value: "all", label: "All", count: 5 },
  { value: "live", label: "Live now", count: 1 },
  { value: "joined", label: "Joined", count: 1234 },
  { value: "phones", label: "Phones" },
];

describe("FilterChips", () => {
  it("a named group of toggle buttons, pressed only on the selected one", () => {
    renderIntl(
      <FilterChips options={OPTIONS} value="live" onChange={() => {}} label="Filter drops" />,
    );
    const group = screen.getByRole("group", { name: "Filter drops" });
    const buttons = within(group).getAllByRole("button");
    expect(buttons).toHaveLength(4);
    expect(buttons.filter((b) => b.getAttribute("aria-pressed") === "true")).toEqual([
      screen.getByRole("button", { name: /^Live now/ }),
    ]);
    for (const button of buttons) expect(button).toHaveAttribute("aria-pressed");
  });

  it("selected: indigo with white text; the others white with a line ring", () => {
    renderIntl(
      <FilterChips options={OPTIONS} value="all" onChange={() => {}} label="Filter drops" />,
    );
    const pill = (button: HTMLElement) => button.querySelector("[data-pill]");
    const selected = screen.getByRole("button", { pressed: true });
    expect(pill(selected)).toHaveClass("bg-indigo", "text-white");
    expect(pill(selected)).not.toHaveClass("inset-shadow-ring-1");
    const other = screen.getByRole("button", { name: /^Joined/ });
    expect(pill(other)).toHaveClass("bg-white", "inset-shadow-ring-1");
    expect(pill(other)).not.toHaveClass("bg-indigo");
  });

  it("counts after the label, formatted; an option without one shows its label alone", () => {
    renderIntl(
      <FilterChips options={OPTIONS} value="all" onChange={() => {}} label="Filter drops" />,
    );
    expect(screen.getByRole("button", { name: "All · 5" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Joined · 1,234" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Phones" })).toBeInTheDocument();
  });

  it("a tap asks for its value; it never selects itself", async () => {
    const onChange = vi.fn();
    renderIntl(
      <FilterChips options={OPTIONS} value="all" onChange={onChange} label="Filter drops" />,
    );
    await userEvent.click(screen.getByRole("button", { name: /^Phones/ }));
    expect(onChange).toHaveBeenCalledWith("phones");
    expect(screen.getByRole("button", { name: "All · 5" })).toHaveAttribute("aria-pressed", "true");
  });

  it("36 px pills inside 48 px buttons (the target's own box, F26b) with a focus ring; the row scrolls in its own box", () => {
    renderIntl(
      <FilterChips options={OPTIONS} value="all" onChange={() => {}} label="Filter drops" />,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button).toHaveClass("min-h-tap-min", "min-w-tap-min", "rounded-pill", "focus-ring");
      expect(button).not.toHaveClass("before:absolute");
      expect(button.querySelector("[data-pill]")).toHaveClass("h-chip-h", "rounded-pill");
    }
    expect(screen.getByRole("group")).toHaveClass("overflow-x-auto");
  });

  it("a placement class lands on the scroll box itself (a bleed's side padding scrolls with the chips)", () => {
    renderIntl(
      <FilterChips
        className="-mx-page-x px-page-x"
        options={[{ value: "all", label: "All" }]}
        value="all"
        onChange={() => {}}
        label="Filter drops"
      />,
    );
    expect(screen.getByRole("group")).toHaveClass("overflow-x-auto", "-mx-page-x", "px-page-x");
  });

  it("in Amharic", () => {
    renderIntl(
      <FilterChips
        options={[
          { value: "all", label: "ሁሉም", count: 5 },
          { value: "live", label: "አሁን ቀጥታ", count: 1 },
        ]}
        value="all"
        onChange={() => {}}
        label="ጨረታዎችን አጣራ"
      />,
      "am",
    );
    expect(screen.getByRole("group", { name: "ጨረታዎችን አጣራ" })).toBeInTheDocument();
    const chip = screen.getByRole("button", { name: "ሁሉም · 5" });
    expect(chip).toHaveAttribute("aria-pressed", "true");
    // Amharic at 13 px at least: Caption, never Micro.
    expect(chip.querySelector("[data-pill]")).toHaveClass("text-caption");
  });
});
