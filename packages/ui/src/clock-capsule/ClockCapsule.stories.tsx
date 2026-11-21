import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useState, type ReactNode } from "react";
import { useNow } from "../hooks/use-now";
import { ClockCapsule } from "./ClockCapsule";

const meta = { title: "DesignSystem/ClockCapsule" } satisfies Meta;
export default meta;
type Story = StoryObj;

/** The pinned bottom bar's white (design-spec §5), where the capsule sits. */
function Bar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-sheet bg-white p-6 shadow-sheet">
      {children}
    </div>
  );
}

/**
 * A server deadline `ms` after the story opens that re-arms itself before it runs out, so a ticking state holds while
 * it is looked at and checked (story-only; the room gets its deadline from the server).
 */
function useDeadline(ms: number): string {
  const now = useNow(250);
  const [deadline, setDeadline] = useState(() => Date.now() + ms);
  useEffect(() => {
    if (now !== null && deadline - now < 1_000) setDeadline(now + ms);
  }, [now, deadline, ms]);
  return new Date(deadline).toISOString();
}

function Ticking({
  ms,
  mode,
  phaseIndex,
}: {
  ms: number;
  mode: "live" | "offline";
  phaseIndex: number;
}) {
  const deadlineAt = useDeadline(ms);
  return (
    <ClockCapsule mode={mode} deadlineAt={deadlineAt} serverOffsetMs={0} phaseIndex={phaseIndex} />
  );
}

/** C1: 0:52 in the Hot phase (orange ring). */
export const Live: Story = {
  render: () => (
    <Bar>
      <Ticking ms={52_000} mode="live" phaseIndex={2} />
    </Bar>
  ),
};

/** The ring in each phase's colour: Warm-up, Heating, Hot, Final. */
export const Phases: Story = {
  render: () => (
    <Bar>
      {[0, 1, 2, 3].map((phaseIndex) => (
        <Ticking
          key={phaseIndex}
          ms={(5 - phaseIndex) * 60_000}
          mode="live"
          phaseIndex={phaseIndex}
        />
      ))}
    </Bar>
  ),
};

/** C7: the last 10 s — red, pink ring, the digits pulse (not under reduced motion). */
export const Final: Story = {
  render: () => (
    <Bar>
      <Ticking ms={7_000} mode="live" phaseIndex={3} />
    </Bar>
  ),
};

/** C10: the socket is stale — grey, still counting (the clock runs on the server). */
export const Offline: Story = {
  render: () => (
    <Bar>
      <Ticking ms={33_000} mode="offline" phaseIndex={3} />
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
      phaseIndex={2}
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

/** C8: the drop has ended — 0:00, grey. */
export const Ended: Story = {
  render: () => (
    <Bar>
      <ClockCapsule mode="ended" />
    </Bar>
  ),
};
