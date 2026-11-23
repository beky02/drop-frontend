import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { BidButton } from "./BidButton";

const meta = { title: "DesignSystem/BidButton" } satisfies Meta;
export default meta;
type Story = StoryObj;

const noop = () => {};

/** The pinned bottom bar's white (design-spec §5), where the button sits. */
function Bar({ children }: { children: ReactNode }) {
  return <div className="rounded-sheet bg-white p-4 shadow-sheet">{children}</div>;
}

/** C1: the first bid, ETB 2 (200 santim). */
export const Ready: Story = {
  render: () => (
    <Bar>
      <BidButton state="ready" feeSantim={200} onBid={noop} />
    </Bar>
  ),
};

/** C5: outbid, the next bid ETB 10. */
export const Back: Story = {
  render: () => (
    <Bar>
      <BidButton state="back" feeSantim={1000} onBid={noop} />
    </Bar>
  ),
};

/** A free bid token pays the next bid (F06b): no "ETB 0". */
export const Free: Story = {
  render: () => (
    <Bar>
      <BidButton state="back" feeSantim={1000} free onBid={noop} />
    </Bar>
  ),
};

/** C2: locked until the server answers. */
export const Sending: Story = {
  render: () => (
    <Bar>
      <BidButton state="sending" />
    </Bar>
  ),
};

/** C3/C4: the server says you lead. */
export const Leading: Story = {
  render: () => (
    <Bar>
      <BidButton state="leading" />
    </Bar>
  ),
};

/** C9a: the balance is short; ETB 100 picked. */
export const Topup: Story = {
  render: () => (
    <Bar>
      <BidButton state="topup" amountSantim={10000} onTopup={noop} />
    </Bar>
  ),
};

/** C9a in the final phase: no top-ups (design-spec §8.6). */
export const TopupPaused: Story = {
  render: () => (
    <Bar>
      <BidButton state="topup" paused />
    </Bar>
  ),
};

/** C9b: the drop's ladder of 10 is used. */
export const AllUsed: Story = {
  render: () => (
    <Bar>
      <BidButton state="allused" maxBids={10} />
    </Bar>
  ),
};

/** C9c: the daily limit is reached. */
export const Daily: Story = {
  render: () => (
    <Bar>
      <BidButton state="daily" />
    </Bar>
  ),
};

/** C9c for the monthly limit (F06a Q1). */
export const Monthly: Story = {
  render: () => (
    <Bar>
      <BidButton state="monthly" />
    </Bar>
  ),
};

/** C10: reconnecting. */
export const Off: Story = {
  render: () => (
    <Bar>
      <BidButton state="off" />
    </Bar>
  ),
};

/** F06a Q2: a snapshot, but the user's own state hasn't come yet. */
export const Syncing: Story = {
  render: () => (
    <Bar>
      <BidButton state="syncing" />
    </Bar>
  ),
};

/** F06a Q2: DROP paused the drop. */
export const Paused: Story = {
  render: () => (
    <Bar>
      <BidButton state="paused" />
    </Bar>
  ),
};

/** C8: the clock hit zero. */
export const Ended: Story = {
  render: () => (
    <Bar>
      <BidButton state="ended" />
    </Bar>
  ),
};

/** A5b: the practice drop — nothing is charged. */
export const Practice: Story = {
  render: () => (
    <Bar>
      <BidButton state="practice" onBid={noop} />
    </Bar>
  ),
};
