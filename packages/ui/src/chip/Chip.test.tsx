import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { AmountChips, BalanceChip, FreeBidsChip, TagChip } from "./Chip";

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

  it("FreeBidsChip and TagChip show their copy", () => {
    renderIntl(
      <>
        <FreeBidsChip count={2} />
        <TagChip />
      </>,
    );
    expect(screen.getByText("2 free bids")).toBeInTheDocument();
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

  it("FreeBidsChip says one free bid in the singular", () => {
    renderIntl(<FreeBidsChip count={1} />);
    expect(screen.getByText("1 free bid")).toBeInTheDocument();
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
