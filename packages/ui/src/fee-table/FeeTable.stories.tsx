import type { Meta, StoryObj } from "@storybook/react-vite";
import { FeeTable } from "./FeeTable";

const meta = { title: "DesignSystem/FeeTable", component: FeeTable } satisfies Meta<
  typeof FeeTable
>;
export default meta;
type Story = StoryObj<typeof meta>;

const LADDER = [2, 3, 5, 8, 10, 15, 20, 25, 30, 40].map((birr) => birr * 100);

/** A3 with an ETB 10 entry: entry + 10 bids, the last total (ETB 168) in red. */
export const Priced: Story = {
  args: { entryFeeSantim: 1000, ladderSantim: LADDER, maxSpendSantim: 16800 },
};

/** A free drop (design-spec §8.5): no entry row; the max is the ladder's total. */
export const Free: Story = {
  args: { entryFeeSantim: 0, ladderSantim: LADDER, maxSpendSantim: 15800 },
};
