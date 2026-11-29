import { useT } from "@drop/i18n";
import { fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { AmountChips, BalanceChip, TagChip } from "./Chip";

describe("chips", () => {
  it("BalanceChip reads Balance ETB 85 from santim", () => {
    const { container } = renderIntl(<BalanceChip balanceSantim={8500} />);
    expect(container).toHaveTextContent("ETB 85");
    expect(screen.getByText("Balance ETB 85")).toHaveClass("sr-only");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("BalanceChip with an action is a button named with the balance", () => {
    const onClick = vi.fn();
    renderIntl(<BalanceChip balanceSantim={125050} onClick={onClick} />);
    fireEvent.click(screen.getByRole("button", { name: "Balance ETB 1,250.50" }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("TagChip shows its copy", () => {
    renderIntl(<TagChip />);
    expect(screen.getByText("Winner takes it home")).toBeInTheDocument();
  });

  it("AmountChips: one pressed, amounts as ETB, a tap picks another", () => {
    const onChange = vi.fn();
    renderIntl(
      <AmountChips
        label="Top up with telebirr"
        amountsSantim={[5000, 10000, 20000, 50000]}
        value={10000}
        onChange={onChange}
      />,
    );
    const group = screen.getByRole("group", { name: "Top up with telebirr" });
    const chips = screen.getAllByRole("button");
    expect(group).toContainElement(chips[0]!);
    expect(chips.map((c) => c.textContent)).toEqual(["ETB 50", "ETB 100", "ETB 200", "ETB 500"]);
    expect(chips.map((c) => c.getAttribute("aria-pressed"))).toEqual([
      "false",
      "true",
      "false",
      "false",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "ETB 200" }));
    expect(onChange).toHaveBeenCalledWith(20000);
  });

  it("AmountChips disabled (a top-up in flight): keeps the chosen amount, ignores taps", () => {
    const onChange = vi.fn();
    renderIntl(
      <AmountChips
        label="Top up"
        amountsSantim={[5000, 10000]}
        value={10000}
        onChange={onChange}
        disabled
      />,
    );
    const chips = screen.getAllByRole("button");
    expect(chips.map((c) => c.getAttribute("aria-disabled"))).toEqual(["true", "true"]);
    expect(chips.map((c) => c.getAttribute("aria-pressed"))).toEqual(["false", "true"]);
    fireEvent.click(chips[0]!);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("AmountChips: four sit 2 × 2 unless the row has 18 rem for them (a 1.3× font, F03a D5); three stay in a row", () => {
    const { rerender } = renderIntl(
      <AmountChips
        label="Top up"
        amountsSantim={[5000, 10000, 20000, 50000]}
        value={null}
        onChange={() => {}}
      />,
    );
    const group = () => screen.getByRole("group", { name: "Top up" });
    expect(group()).toHaveClass("grid", "grid-cols-2", "@min-[18rem]:grid-cols-4");
    expect(group().parentElement).toHaveClass("@container");
    rerender(
      <AmountChips
        label="Top up"
        amountsSantim={[5000, 10000, 20000]}
        value={null}
        onChange={() => {}}
      />,
    );
    expect(group()).toHaveClass("flex");
    expect(group()).not.toHaveClass("grid");
  });

  it("AmountChips with nothing chosen presses none", () => {
    renderIntl(
      <AmountChips label="Top up" amountsSantim={[5000, 10000]} value={null} onChange={() => {}} />,
    );
    expect(screen.getAllByRole("button").map((c) => c.getAttribute("aria-pressed"))).toEqual([
      "false",
      "false",
    ]);
  });
});

/** Sample santim amounts (the screens pass the API's values and their own presets). */
const BALANCE = 8500;
const TOP_UPS = [5000, 10000, 20000, 50000];

function Amounts() {
  const t = useT("join");
  const [value, setValue] = useState<number | null>(10000);
  return (
    <AmountChips label={t("lowPick")} amountsSantim={TOP_UPS} value={value} onChange={setValue} />
  );
}

describe("Chip's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Balance",
      render: () => (
        <div className="flex flex-wrap items-center gap-3">
          <BalanceChip balanceSantim={BALANCE} />
          <BalanceChip balanceSantim={BALANCE} onClick={() => {}} />
        </div>
      ),
    },
    { name: "Tag", render: () => <TagChip /> },
    {
      name: "Amounts",
      render: () => <Amounts />,
      check: (page) => expect(page.querySelectorAll('[aria-pressed="true"]')).toHaveLength(1),
    },
  ]);
});
