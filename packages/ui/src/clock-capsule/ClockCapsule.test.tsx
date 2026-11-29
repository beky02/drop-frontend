import { I18nProvider } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { act, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_TIME, useNow } from "../hooks/use-now";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { ClockCapsule, FINAL_MS } from "./ClockCapsule";

const NOW = Date.UTC(2026, 10, 21, 18, 0, 0); // the fake phone clock
const iso = (ms: number) => new Date(ms).toISOString();

const timer = () => screen.getByRole("timer");
/** The digits a sighted user sees (the timer also carries an sr-only "Time left"). */
const digits = () => timer().querySelector("[data-digits]")?.textContent;
const look = () => timer().closest("[data-look]")?.getAttribute("data-look");
const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("ClockCapsule", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the server's time left: the offset is applied", () => {
    // The server is 3 s ahead of this phone: 52 s on the phone's clock is 49 s on the server's.
    renderIntl(
      <ClockCapsule
        mode="live"
        deadlineAt={iso(NOW + 52_000)}
        serverOffsetMs={3_000}
        phaseIndex={2}
      />,
    );
    expect(digits()).toBe("0:49");
    tick(1_000);
    expect(digits()).toBe("0:48");
  });

  it("0:00 only at the deadline, 0:01 a millisecond before", () => {
    renderIntl(
      <ClockCapsule mode="live" deadlineAt={iso(NOW + 251)} serverOffsetMs={0} phaseIndex={3} />,
    );
    tick(250); // 1 ms left
    expect(digits()).toBe("0:01");
    tick(250);
    expect(digits()).toBe("0:00");
  });

  it("is a timer that doesn't announce its ticks, named Time left", () => {
    renderIntl(
      <ClockCapsule mode="live" deadlineAt={iso(NOW + 52_000)} serverOffsetMs={0} phaseIndex={0} />,
    );
    expect(timer()).toHaveAttribute("aria-live", "off");
    expect(timer().textContent).toBe("Time left 0:52");
    expect(digits()).toBe("0:52");
  });

  it("clocks share the one 250 ms ticker", () => {
    const set = vi.spyOn(globalThis, "setInterval");
    renderIntl(
      <>
        <ClockCapsule
          mode="live"
          deadlineAt={iso(NOW + 52_000)}
          serverOffsetMs={0}
          phaseIndex={0}
        />
        <ClockCapsule mode="offline" deadlineAt={iso(NOW + 30_000)} serverOffsetMs={0} />
      </>,
    );
    expect(vi.getTimerCount()).toBe(1);
    expect(set).toHaveBeenCalledWith(expect.any(Function), 250);
  });

  it("live: the ring is the phase colour", () => {
    const { rerender } = renderIntl(
      <ClockCapsule mode="live" deadlineAt={iso(NOW + 52_000)} serverOffsetMs={0} phaseIndex={0} />,
    );
    const capsule = () => timer().closest("[data-look]")!;
    expect(look()).toBe("live");
    expect(capsule()).toHaveClass("bg-indigo", "ring-phase-1");
    rerender(
      <ClockCapsule mode="live" deadlineAt={iso(NOW + 52_000)} serverOffsetMs={0} phaseIndex={3} />,
    );
    expect(capsule()).toHaveClass("ring-phase-4");
    expect(capsule()).not.toHaveClass("ring-phase-1");
    // A V2 drop's fifth phase (Last call) rings as Final until F27/F28 (F25 D4).
    rerender(
      <ClockCapsule mode="live" deadlineAt={iso(NOW + 52_000)} serverOffsetMs={0} phaseIndex={4} />,
    );
    expect(capsule()).toHaveClass("ring-phase-4");
  });

  it("final from 10 s left, not at 10.001 s; it pulses only where motion is allowed; grey at 0", () => {
    const at = (leftMs: number) => (
      <ClockCapsule mode="live" deadlineAt={iso(NOW + leftMs)} serverOffsetMs={0} phaseIndex={3} />
    );
    const pulse = () => timer().querySelector("[data-digits]")!;
    const { rerender } = renderIntl(at(10_001));
    expect(look()).toBe("live");
    expect(digits()).toBe("0:11");
    expect(pulse()).not.toHaveClass("motion-safe:animate-clock-pulse");
    rerender(at(10_000));
    expect(look()).toBe("final");
    expect(timer().closest("[data-look]")).toHaveClass("bg-final-bg", "ring-danger-bg");
    expect(digits()).toBe("0:10");
    expect(pulse()).toHaveClass("motion-safe:animate-clock-pulse");
    expect(pulse().className).not.toMatch(/(^|\s)animate-/); // never outside motion-safe
    tick(10_000);
    expect(digits()).toBe("0:00");
    expect(look()).toBe("grey"); // the clock has run out: the server's answer follows
    expect(pulse()).not.toHaveClass("motion-safe:animate-clock-pulse");
  });

  it("paused stands still at the pause's server time, grey, and doesn't pulse", () => {
    renderIntl(
      <ClockCapsule mode="paused" deadlineAt={iso(NOW + 60_000)} pausedAt={iso(NOW + 55_000)} />,
    );
    expect(digits()).toBe("0:05");
    tick(5_000);
    expect(digits()).toBe("0:05");
    expect(look()).toBe("grey");
    expect(timer().querySelector("[data-digits]")).not.toHaveClass(
      "motion-safe:animate-clock-pulse",
    );
    expect(vi.getTimerCount()).toBe(0); // a clock that stands still doesn't tick
  });

  it("paused with no pause time (a snapshot during a pause): no digits at all, grey, no ticker", () => {
    // A PAUSED snapshot carries no pause time (contract request 005): any time the client has would show a wrong
    // frozen value, or 0:00 that reads as ended.
    renderIntl(<ClockCapsule mode="paused" deadlineAt={iso(NOW + 20_000)} pausedAt={null} />);
    expect(digits()).toBeUndefined();
    expect(timer().textContent).toBe("Time left " + NO_TIME);
    expect(timer().textContent).not.toMatch(/\d/);
    expect(look()).toBe("grey");
    expect(vi.getTimerCount()).toBe(0);
  });

  it("live → paused → live on one clock: frozen at the pause, then counting to the resumed deadline", () => {
    const { rerender } = renderIntl(
      <ClockCapsule mode="live" deadlineAt={iso(NOW + 35_000)} serverOffsetMs={0} phaseIndex={2} />,
    );
    tick(10_000);
    expect(digits()).toBe("0:25");
    rerender(
      <ClockCapsule mode="paused" deadlineAt={iso(NOW + 35_000)} pausedAt={iso(NOW + 11_000)} />,
    );
    expect(digits()).toBe("0:24");
    expect(vi.getTimerCount()).toBe(0);
    tick(60_000);
    expect(digits()).toBe("0:24");
    // resumed: the server moves the deadline by the pause
    rerender(
      <ClockCapsule
        mode="live"
        deadlineAt={iso(NOW + 70_000 + 30_000)}
        serverOffsetMs={0}
        phaseIndex={2}
      />,
    );
    expect(digits()).toBe("0:30");
    expect(look()).toBe("live");
    tick(1_000);
    expect(digits()).toBe("0:29");
  });

  it("final → live when a bid moves the deadline out: the pulse stops", () => {
    const at = (deadlineMs: number) => (
      <ClockCapsule mode="live" deadlineAt={iso(deadlineMs)} serverOffsetMs={0} phaseIndex={3} />
    );
    const { rerender } = renderIntl(at(NOW + 7_000));
    expect(look()).toBe("final");
    rerender(at(NOW + 30_000));
    expect(look()).toBe("live");
    expect(digits()).toBe("0:30");
    expect(timer().querySelector("[data-digits]")).not.toHaveClass(
      "motion-safe:animate-clock-pulse",
    );
  });

  it("offline keeps counting from the last deadline, grey (the clock runs on the server)", () => {
    renderIntl(<ClockCapsule mode="offline" deadlineAt={iso(NOW + 30_000)} serverOffsetMs={0} />);
    expect(digits()).toBe("0:30");
    expect(look()).toBe("grey");
    expect(timer().closest("[data-look]")).toHaveClass("bg-offline");
    tick(1_000);
    expect(digits()).toBe("0:29");
  });

  it("ended reads 0:00, grey", () => {
    renderIntl(<ClockCapsule mode="ended" />);
    expect(digits()).toBe("0:00");
    expect(look()).toBe("grey");
  });

  it("renders a placeholder, not a huge time, from the server snapshot", () => {
    const html = renderToString(
      <I18nProvider messages={ALL_NAMESPACES} locale="en">
        <ClockCapsule
          mode="live"
          deadlineAt={iso(NOW + 52_000)}
          serverOffsetMs={0}
          phaseIndex={0}
        />
      </I18nProvider>,
    );
    expect(html).toContain(NO_TIME);
    expect(html).not.toMatch(/\d:\d\d/);
  });

  it("refuses a phase it has no colour for", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() =>
      renderIntl(
        <ClockCapsule mode="live" deadlineAt={iso(NOW)} serverOffsetMs={0} phaseIndex={5} />,
      ),
    ).toThrow(RangeError);
  });
});

/** The pinned bottom bar's white (design-spec §5), where the capsule sits. */
function Bar({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-4 rounded-sheet bg-white p-6 shadow-v1-sheet">
      {children}
    </div>
  );
}

/**
 * A server deadline `ms` after the state opens that re-arms itself every `cycleMs` (by default before the final 10 s),
 * so a ticking state holds while it is looked at and checked (test-only; the room gets its deadline from the server).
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

function FinalClock() {
  const deadlineAt = useDeadline(7_000, 6_000);
  return <ClockCapsule mode="live" deadlineAt={deadlineAt} serverOffsetMs={0} phaseIndex={3} />;
}

function OfflineClock() {
  const deadlineAt = useDeadline(33_000);
  return <ClockCapsule mode="offline" deadlineAt={deadlineAt} serverOffsetMs={0} />;
}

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

/** A clock in this look, showing these digits. */
function clock(page: HTMLElement, look: string, digits: RegExp) {
  expect(page.querySelector("[data-look]")?.getAttribute("data-look")).toBe(look);
  expect(page.querySelector("[data-digits]")?.textContent).toMatch(digits);
}

// On the real clock, as the stories ran: each state's deadline is set from the moment it opens.
describe("ClockCapsule's states (were stories, F38)", () => {
  itRendersEachState([
    {
      // C1: 0:52 in the Hot phase (orange ring).
      name: "Live",
      render: () => (
        <Bar>
          <Live1 ms={52_000} phaseIndex={2} />
        </Bar>
      ),
      check: (page) => clock(page, "live", /^0:5\d$/),
    },
    {
      // The ring in each phase's colour, at a time each phase's reset allows: 4:12, 2:40, 0:52, 0:24.
      name: "Phases",
      render: () => (
        <Bar>
          <Live1 ms={252_000} phaseIndex={0} />
          <Live1 ms={160_000} phaseIndex={1} />
          <Live1 ms={52_000} phaseIndex={2} />
          <Live1 ms={24_000} phaseIndex={3} />
        </Bar>
      ),
      check: (page) =>
        expect(
          [...page.querySelectorAll('[data-look="live"]')].map((c) =>
            [...c.classList].find((k) => k.startsWith("ring-phase-")),
          ),
        ).toEqual(["ring-phase-1", "ring-phase-2", "ring-phase-3", "ring-phase-4"]),
    },
    {
      // C7: the last 10 s — red, pink ring, the digits pulse (not under reduced motion).
      name: "Final",
      render: () => (
        <Bar>
          <FinalClock />
        </Bar>
      ),
      check: (page) => {
        clock(page, "final", /^0:0\d$/);
        expect(page.querySelector("[data-digits]")).toHaveClass("motion-safe:animate-clock-pulse");
      },
    },
    {
      // C10: the socket is stale — grey, still counting (the clock runs on the server).
      name: "Offline",
      render: () => (
        <Bar>
          <OfflineClock />
        </Bar>
      ),
      check: (page) => clock(page, "grey", /^0:3\d$/),
    },
    {
      // The drop is PAUSED: the clock stands still at the pause (0:45), grey.
      name: "Paused",
      render: () => (
        <Bar>
          <PausedClock />
        </Bar>
      ),
      check: (page) => clock(page, "grey", /^0:45$/),
    },
    {
      // PAUSED, joined from a snapshot: the pause time is unknown (contract request 005), so no digits.
      name: "PausedNoTime",
      render: () => (
        <Bar>
          <ClockCapsule mode="paused" deadlineAt={new Date(0).toISOString()} pausedAt={null} />
        </Bar>
      ),
      check: (page) => {
        expect(page.querySelector('[data-look="grey"] [data-digits]')).toBeNull();
        expect(page.querySelector('[role="timer"]')?.textContent).not.toMatch(/\d/);
      },
    },
    {
      // C8: the drop has ended — 0:00, grey.
      name: "Ended",
      render: () => (
        <Bar>
          <ClockCapsule mode="ended" />
        </Bar>
      ),
      check: (page) => clock(page, "grey", /^0:00$/),
    },
  ]);
});
