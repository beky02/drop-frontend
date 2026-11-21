import type { Meta, StoryObj } from "@storybook/react-vite";
import { LeaderRow } from "./LeaderRow";

const meta = { title: "DesignSystem/LeaderRow" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** Someone else leads; they opted in to show their masked number. */
export const Other: Story = {
  render: () => (
    <LeaderRow handle="Meron_19" phoneMask="+251 9•• ••• •42" bidCount={213} you={false} />
  ),
};

/** The server says you lead: green. */
export const You: Story = {
  render: () => <LeaderRow handle="Selam_42" phoneMask={null} bidCount={214} you />,
};
