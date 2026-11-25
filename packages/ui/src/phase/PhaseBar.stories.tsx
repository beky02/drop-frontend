import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { PhaseBar } from "./PhaseBar";

const meta = { title: "DesignSystem/PhaseBar" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** The pinned bottom bar's white (design-spec §5), under the clock. */
function Bar({ children }: { children: ReactNode }) {
  return <div className="rounded-sheet bg-white p-4 shadow-v1-sheet">{children}</div>;
}

export const WarmUp: Story = {
  render: () => (
    <Bar>
      <PhaseBar count={4} current={0} />
    </Bar>
  ),
};

export const Heating: Story = {
  render: () => (
    <Bar>
      <PhaseBar count={4} current={1} />
    </Bar>
  ),
};

export const Hot: Story = {
  render: () => (
    <Bar>
      <PhaseBar count={4} current={2} />
    </Bar>
  ),
};

export const Final: Story = {
  render: () => (
    <Bar>
      <PhaseBar count={4} current={3} />
    </Bar>
  ),
};

/** C10: every segment grey while the socket is stale. */
export const Offline: Story = {
  render: () => (
    <Bar>
      <PhaseBar count={4} current={2} offline />
    </Bar>
  ),
};
