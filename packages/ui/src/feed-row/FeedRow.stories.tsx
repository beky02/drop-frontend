import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { FeedRow } from "./FeedRow";

const meta = { title: "DesignSystem/FeedRow" } satisfies Meta;
export default meta;
type Story = StoryObj;

type Bid = { handle: string; phoneMask: string | null; seq: number; agoMs: number; you?: boolean };

/** "Latest bids": five rows, newest first, their times fixed when the story opens (so they age as it runs). */
function FeedList({ bids, bot = false }: { bids: Bid[]; bot?: boolean }) {
  const [opened] = useState(() => Date.now());
  return (
    <ul className="flex flex-col gap-1">
      {bids.map((bid) =>
        bot && !bid.you ? (
          <FeedRow
            key={bid.seq}
            kind="bot"
            handle={bid.handle}
            seq={bid.seq}
            at={new Date(opened - bid.agoMs).toISOString()}
            serverOffsetMs={0}
          />
        ) : (
          <FeedRow
            key={bid.seq}
            kind="bidder"
            handle={bid.handle}
            phoneMask={bid.phoneMask}
            seq={bid.seq}
            at={new Date(opened - bid.agoMs).toISOString()}
            serverOffsetMs={0}
            you={bid.you}
          />
        ),
      )}
    </ul>
  );
}

/** A masked number (opted in), number hidden (not opted in), your own bid, and times from now to minutes ago. */
export const Feed: Story = {
  render: () => (
    <FeedList
      bids={[
        { handle: "Meron_19", phoneMask: "+251 9•• ••• •42", seq: 213, agoMs: 0 },
        { handle: "Selam_42", phoneMask: null, seq: 212, agoMs: 6_000, you: true },
        { handle: "Abel_77", phoneMask: null, seq: 211, agoMs: 21_000 },
        { handle: "Hana_08", phoneMask: "+251 9•• ••• •17", seq: 210, agoMs: 75_000 },
        { handle: "Dawit_3", phoneMask: null, seq: 209, agoMs: 245_000 },
      ]}
    />
  ),
};

/** A5b: practice bots say "Practice bot", never a number. */
export const Bots: Story = {
  render: () => (
    <FeedList
      bot
      bids={[
        { handle: "Bot_2", phoneMask: null, seq: 9, agoMs: 2_000 },
        { handle: "Selam_42", phoneMask: null, seq: 8, agoMs: 9_000, you: true },
        { handle: "Bot_1", phoneMask: null, seq: 7, agoMs: 14_000 },
      ]}
    />
  ),
};
