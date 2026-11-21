import type { Meta, StoryObj } from "@storybook/react-vite";
import { LeaderRow } from "./LeaderRow";

const meta = { title: "DesignSystem/LeaderRow" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** Someone else leads. */
export const Other: Story = {
  render: () => <LeaderRow handle="Meron_19" bidCount={213} you={false} />,
};

/** The server says you lead: green. */
export const You: Story = {
  render: () => <LeaderRow handle="Selam_42" bidCount={214} you />,
};
