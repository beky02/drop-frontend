import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { StatusLine } from "./StatusLine";

const meta = { title: "DesignSystem/StatusLine" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** The pinned bottom bar's white (design-spec §5), where the line sits. */
function Bar({ children }: { children: ReactNode }) {
  return <div className="rounded-sheet bg-white p-4 shadow-v1-sheet">{children}</div>;
}

/** C1. */
export const NotYet: Story = {
  render: () => (
    <Bar>
      <StatusLine status="notYet" />
    </Bar>
  ),
};

/** A5b. */
export const Practice: Story = {
  render: () => (
    <Bar>
      <StatusLine status="practice" />
    </Bar>
  ),
};

/** C3/C4. */
export const Leading: Story = {
  render: () => (
    <Bar>
      <StatusLine status="leading" />
    </Bar>
  ),
};

/** C5. */
export const Outbid: Story = {
  render: () => (
    <Bar>
      <StatusLine status="outbid" by="Meron_19" />
    </Bar>
  ),
};

/** C9a: balance ETB 4, next bid ETB 10. */
export const Topup: Story = {
  render: () => (
    <Bar>
      <StatusLine status="topup" balanceSantim={400} nextFeeSantim={1000} />
    </Bar>
  ),
};

/** C9b: the drop's ladder of 10. */
export const AllUsed: Story = {
  render: () => (
    <Bar>
      <StatusLine status="allUsed" maxBids={10} />
    </Bar>
  ),
};

/** C9c: the daily limit, ETB 300. */
export const Daily: Story = {
  render: () => (
    <Bar>
      <StatusLine status="daily" limitSantim={30000} />
    </Bar>
  ),
};

/** C9c for the monthly limit (F06a Q1). */
export const Monthly: Story = {
  render: () => (
    <Bar>
      <StatusLine status="monthly" limitSantim={200000} />
    </Bar>
  ),
};

/** F06a Q2: DROP paused the drop. */
export const Paused: Story = {
  render: () => (
    <Bar>
      <StatusLine status="paused" />
    </Bar>
  ),
};

/** C8. */
export const Ended: Story = {
  render: () => (
    <Bar>
      <StatusLine status="ended" />
    </Bar>
  ),
};

/** C10. */
export const Offline: Story = {
  render: () => (
    <Bar>
      <StatusLine status="offline" />
    </Bar>
  ),
};
