import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ReactNode } from "react";
import { StartCountdown } from "./StartCountdown";

const meta = { title: "DesignSystem/StartCountdown" } satisfies Meta;
export default meta;
type Story = StoryObj;

const HOUR = 3_600_000;

/** B1's countdown card (design-spec §4), where the countdown sits. */
function Card({ children }: { children: ReactNode }) {
  return <div className="rounded-card bg-white px-4 py-6">{children}</div>;
}

/** A start `ms` after the story opens (story-only; the waiting room gets `startAt` from the server). */
function From({ ms, serverOffsetMs = 0 }: { ms: number; serverOffsetMs?: number | null }) {
  const [startAt] = useState(() => new Date(Date.now() + ms).toISOString());
  return (
    <Card>
      <StartCountdown startAt={startAt} serverOffsetMs={serverOffsetMs} />
    </Card>
  );
}

/** Under a day: 5:14:30 to the start. */
export const Counting: Story = { render: () => <From ms={5 * HOUR + 14 * 60_000 + 30_000} /> };

/** Days ahead: "2 days" over 5:00:00. */
export const Days: Story = { render: () => <From ms={2 * 24 * HOUR + 5 * HOUR} /> };

/** The start has come and the server hasn't said "started" yet: 0:00, "Starting now…". */
export const Starting: Story = { render: () => <From ms={-1_000} /> };

/** No server clock yet (before the first pong): the start's date and time, no countdown. */
export const NoOffset: Story = { render: () => <From ms={5 * HOUR} serverOffsetMs={null} /> };
