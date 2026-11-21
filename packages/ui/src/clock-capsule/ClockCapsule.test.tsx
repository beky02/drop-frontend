import { I18nProvider } from "@drop/i18n";
import { act, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_TIME } from "../hooks/use-now";
import { renderIntl } from "../test/render";
import { ClockCapsule } from "./ClockCapsule";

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
        <ClockCapsule
          mode="offline"
          deadlineAt={iso(NOW + 30_000)}
          serverOffsetMs={0}
          phaseIndex={0}
        />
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
      <ClockCapsule
        mode="paused"
        deadlineAt={iso(NOW + 60_000)}
        pausedAt={iso(NOW + 55_000)}
        phaseIndex={3}
      />,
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

  it("offline keeps counting from the last deadline, grey (the clock runs on the server)", () => {
    renderIntl(
      <ClockCapsule
        mode="offline"
        deadlineAt={iso(NOW + 30_000)}
        serverOffsetMs={0}
        phaseIndex={1}
      />,
    );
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
      <I18nProvider locale="en">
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
        <ClockCapsule mode="live" deadlineAt={iso(NOW)} serverOffsetMs={0} phaseIndex={4} />,
      ),
    ).toThrow(RangeError);
  });
});
