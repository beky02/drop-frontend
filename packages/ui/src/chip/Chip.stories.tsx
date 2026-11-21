import { useT } from "@drop/i18n";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { AmountChips, BalanceChip, FreeBidsChip, TagChip } from "./Chip";

const meta = { title: "DesignSystem/Chip" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** Sample santim amounts (the screens pass the API's values and their own presets). */
const BALANCE = 8500;
const TOP_UPS = [5000, 10000, 20000, 50000];

export const Balance: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <BalanceChip balanceSantim={BALANCE} />
      <BalanceChip balanceSantim={BALANCE} onClick={() => {}} />
    </div>
  ),
};

export const FreeBids: Story = { render: () => <FreeBidsChip count={2} /> };

export const Tag: Story = { render: () => <TagChip /> };

export const Amounts: Story = {
  render: function Amounts() {
    const t = useT("join");
    const [value, setValue] = useState<number | null>(10000);
    return (
      <AmountChips label={t("lowPick")} amountsSantim={TOP_UPS} value={value} onChange={setValue} />
    );
  },
};
