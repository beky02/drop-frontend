import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ReactNode } from "react";
import { useNow } from "../hooks/use-now";
import { ClockCapsule, FINAL_MS } from "./ClockCapsule";

const meta = { title: "DesignSystem/ClockCapsule" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** The pinned bottom bar's white (design-spec §5), where the capsule sits. */
function Bar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-sheet bg-white p-6 shadow-v1-sheet">
      {children}
    </div>
  );
}

/**
 * A server deadline `ms` after the story opens that re-arms itself every `cycleMs` (by default before the final 10 s),
 * so a ticking state holds while it is looked at and checked (story-only; the room gets its deadline from the
 * server).
 */
function useDeadline(ms: number, cycleMs = ms - FINAL_MS - 1_000): string {
  const now = useNow(250);
  const [opened] = useState(() => Date.now());
  const elapsed = Math.max(0, (now ?? opened) - opened);
  return new Date(opened + Math.floor(elapsed / cycleMs) * cycleMs + ms).toISOString();
}

function Live1({ ms, phaseIndex }: { ms: number; phaseIndex: number }) {
  const deadlineAt = useDeadline(ms);
  return (
    <ClockCapsule mode="live" deadlineAt={deadlineAt} serverOffsetMs={0} phaseIndex={phaseIndex} />
  );
}

/** C1: 0:52 in the Hot phase (orange ring). */
export const Live: Story = {
  render: () => (
    <Bar>
      <Live1 ms={52_000} phaseIndex={2} />
    </Bar>
  ),
};

/** The ring in each phase's colour, at a time each phase's reset allows: 4:12, 2:40, 0:52, 0:24. */
export const Phases: Story = {
  render: () => (
    <Bar>
      <Live1 ms={252_000} phaseIndex={0} />
      <Live1 ms={160_000} phaseIndex={1} />
      <Live1 ms={52_000} phaseIndex={2} />
      <Live1 ms={24_000} phaseIndex={3} />
    </Bar>
  ),
};

function FinalClock() {
  const deadlineAt = useDeadline(7_000, 6_000);
  return <ClockCapsule mode="live" deadlineAt={deadlineAt} serverOffsetMs={0} phaseIndex={3} />;
}

/** C7: the last 10 s — red, pink ring, the digits pulse (not under reduced motion). */
export const Final: Story = {
  render: () => (
    <Bar>
      <FinalClock />
    </Bar>
  ),
};

function OfflineClock() {
  const deadlineAt = useDeadline(33_000);
  return <ClockCapsule mode="offline" deadlineAt={deadlineAt} serverOffsetMs={0} />;
}

/** C10: the socket is stale — grey, still counting (the clock runs on the server). */
export const Offline: Story = {
  render: () => (
    <Bar>
      <OfflineClock />
    </Bar>
  ),
};

function PausedClock() {
  const [at] = useState(() => Date.now());
  return (
    <ClockCapsule
      mode="paused"
      deadlineAt={new Date(at + 60_000).toISOString()}
      pausedAt={new Date(at + 15_000).toISOString()}
    />
  );
}

/** The drop is PAUSED: the clock stands still at the pause (0:45), grey. */
export const Paused: Story = {
  render: () => (
    <Bar>
      <PausedClock />
    </Bar>
  ),
};

/** PAUSED, joined from a snapshot: the pause time is unknown (contract request 005), so no digits. */
export const PausedNoTime: Story = {
  render: () => (
    <Bar>
      <ClockCapsule mode="paused" deadlineAt={new Date(0).toISOString()} pausedAt={null} />
    </Bar>
  ),
};

/** C8: the drop has ended — 0:00, grey. */
export const Ended: Story = {
  render: () => (
    <Bar>
      <ClockCapsule mode="ended" />
    </Bar>
  ),
};
