import type { Meta, StoryObj } from "@storybook/react-vite";
import { PhaseBadge } from "./PhaseBadge";

const meta = { title: "DesignSystem/PhaseBadge" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** The app bar's badge in each phase, with PRD §4.3's resets: 5:00, 3:00, 1:00, 0:30. */
export const All: Story = {
  render: () => (
    <div className="flex flex-col items-start gap-3 rounded-card bg-white p-4">
      {[300, 180, 60, 30].map((resetS, phaseIndex) => (
        <PhaseBadge key={phaseIndex} phaseIndex={phaseIndex} resetS={resetS} />
      ))}
    </div>
  ),
};
