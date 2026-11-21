import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { SpendBar } from "./SpendBar";

const meta = { title: "DesignSystem/SpendBar" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** The pinned bottom bar's white (design-spec §5), where the bar sits. */
function Bar({ children }: { children: ReactNode }) {
  return <div className="rounded-sheet bg-white p-4 shadow-sheet">{children}</div>;
}

// Sample santim: ETB 10 entry + PRD §4.2's ladder (ETB 158) = ETB 168 max; a daily limit of ETB 300.
const MAX = 16800;
const LIMIT = 30000;

/** Joined, no bid yet: the entry fee is spent. */
export const Start: Story = {
  render: () => (
    <Bar>
      <SpendBar bidsLeft={10} spentSantim={1000} maxSpendSantim={MAX} />
    </Bar>
  ),
};

/** Four bids in: ETB 10 + 2 + 3 + 5 + 8. */
export const Midway: Story = {
  render: () => (
    <Bar>
      <SpendBar bidsLeft={6} spentSantim={2800} maxSpendSantim={MAX} />
    </Bar>
  ),
};

/** C9b: the max is reached — the bar turns amber. */
export const Maxed: Story = {
  render: () => (
    <Bar>
      <SpendBar bidsLeft={0} spentSantim={MAX} maxSpendSantim={MAX} />
    </Bar>
  ),
};

/** C11: today ETB 246 of ETB 300 (82 %) — the amber today line. */
export const NearLimit: Story = {
  render: () => (
    <Bar>
      <SpendBar
        bidsLeft={6}
        spentSantim={2800}
        maxSpendSantim={MAX}
        todaySpentSantim={24600}
        dailyLimitSantim={LIMIT}
      />
    </Bar>
  ),
};

/** C9c: today at the limit — red. */
export const AtLimit: Story = {
  render: () => (
    <Bar>
      <SpendBar
        bidsLeft={5}
        spentSantim={3800}
        maxSpendSantim={MAX}
        todaySpentSantim={LIMIT}
        dailyLimitSantim={LIMIT}
      />
    </Bar>
  ),
};
