import { act, screen } from "@testing-library/react";
import { useState, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { I18nProvider } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NO_TIME } from "../hooks/use-now";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { StartCountdown } from "./StartCountdown";

const NOW = Date.UTC(2026, 10, 23, 17, 0, 0); // the fake phone clock: 8:00 PM in Addis
const iso = (ms: number) => new Date(ms).toISOString();
const HOUR = 3_600_000;

const timer = () => screen.getByRole("timer");
const digits = () => timer().querySelector("[data-digits]")?.textContent;
const tick = (ms: number) => act(() => vi.advanceTimersByTime(ms));

describe("StartCountdown (B1)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts down to the start on the server's clock: the offset is applied", () => {
    // The server is 90 s ahead of this phone: 5:14:30 to the start on the phone's clock is 5:13:00 on the server's.
    renderIntl(
      <StartCountdown
        startAt={iso(NOW + 5 * HOUR + 14 * 60_000 + 30_000)}
        serverOffsetMs={90_000}
      />,
    );
    expect(digits()).toBe("5:13:00");
    tick(1_000);
    expect(digits()).toBe("5:12:59");
  });

  it("is a timer named Starts in that doesn't announce its ticks", () => {
    renderIntl(<StartCountdown startAt={iso(NOW + 52_000)} serverOffsetMs={0} />);
    expect(timer()).toHaveAttribute("aria-live", "off");
    expect(timer()).toHaveAccessibleName("Starts in");
    expect(digits()).toBe("0:52");
  });

  it("days ahead: the days on their own line, then h:mm:ss", () => {
    renderIntl(<StartCountdown startAt={iso(NOW + 2 * 24 * HOUR + 5 * HOUR)} serverOffsetMs={0} />);
    expect(timer().querySelector("[data-days]")?.textContent).toBe("2 days");
    expect(digits()).toBe("5:00:00");
    // A space between them: a reader that flattens the timer's text hears "2 days 5:00:00" (a11y A5).
    expect(timer().textContent).toBe("2 days 5:00:00");
  });

  it("at the start: 0:00 and Starting now…, never below zero", () => {
    renderIntl(<StartCountdown startAt={iso(NOW + 400)} serverOffsetMs={0} />);
    expect(digits()).toBe("0:01");
    expect(timer()).toHaveAccessibleName("Starts in");
    tick(500);
    expect(digits()).toBe("0:00");
    expect(timer()).toHaveAccessibleName("Starting now…");
    tick(5_000);
    expect(digits()).toBe("0:00");
  });

  it("no server clock yet (before the first pong): the date in Addis, never a countdown from the phone", () => {
    renderIntl(<StartCountdown startAt={iso(NOW + 5 * HOUR)} serverOffsetMs={null} />);
    expect(screen.queryByRole("timer")).toBeNull();
    expect(screen.getByText("Starts Nov 24, 1:00 AM")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\d:\d\d:\d\d/);
  });

  it("no server clock yet, showDate off (the caller shows the date): the placeholder, still no countdown", () => {
    renderIntl(
      <StartCountdown startAt={iso(NOW + 5 * HOUR)} serverOffsetMs={null} showDate={false} />,
    );
    expect(screen.queryByText(/Starts Nov/)).toBeNull();
    expect(screen.getByText("Starts in")).toBeInTheDocument();
    expect(document.body.textContent).toContain(NO_TIME);
    expect(document.body.textContent).not.toMatch(/\d:\d\d/);
  });

  it("a start that isn't a date: the placeholder, never a thrown render (live-clock L5)", () => {
    renderIntl(<StartCountdown startAt="soon" serverOffsetMs={0} />);
    expect(document.body.textContent).toContain(NO_TIME);
  });

  it("the exported HTML shows the placeholder, not a countdown from 0", () => {
    const html = renderToString(
      <I18nProvider messages={ALL_NAMESPACES} locale="en">
        <StartCountdown startAt={iso(NOW + 52_000)} serverOffsetMs={0} />
      </I18nProvider>,
    );
    expect(html).toContain(NO_TIME);
    expect(html).not.toContain("0:52");
  });

  it("Amharic: the label and days are translated", () => {
    renderIntl(
      <StartCountdown startAt={iso(NOW + 2 * 24 * HOUR + 5 * HOUR)} serverOffsetMs={0} />,
      "am",
    );
    expect(timer()).toHaveAccessibleName("ለመጀመር");
    expect(timer().querySelector("[data-days]")?.textContent).toBe("2 ቀን");
  });
});

/** B1's countdown card (design-spec §4), where the countdown sits. */
function Card({ children }: { children: ReactNode }) {
  return <div className="rounded-card bg-white px-4 py-6">{children}</div>;
}

/** A start `ms` after the state opens (test-only; the waiting room gets `startAt` from the server). */
function From({ ms, serverOffsetMs = 0 }: { ms: number; serverOffsetMs?: number | null }) {
  const [startAt] = useState(() => new Date(Date.now() + ms).toISOString());
  return (
    <Card>
      <StartCountdown startAt={startAt} serverOffsetMs={serverOffsetMs} />
    </Card>
  );
}

// On the real clock, as the stories ran: each start is set from the moment the state opens.
describe("StartCountdown's states (were stories, F38)", () => {
  itRendersEachState([
    {
      // Under a day: 5:14:30 to the start.
      name: "Counting",
      render: () => <From ms={5 * HOUR + 14 * 60_000 + 30_000} />,
      check: (page) => {
        expect(page.querySelector("[data-digits]")?.textContent).toMatch(/^5:1[34]:\d\d$/);
        expect(page.querySelector("[data-days]")).toBeNull();
      },
    },
    {
      // Days ahead: "2 days" over 5:00:00.
      name: "Days",
      render: () => <From ms={2 * 24 * HOUR + 5 * HOUR} />,
      check: (page) => {
        expect(page.querySelector("[data-days]")?.textContent).toMatch(/^2 (days|ቀን)$/);
        expect(page.querySelector("[data-digits]")?.textContent).toMatch(/^[45]:\d\d:\d\d$/);
      },
    },
    {
      // The start has come and the server hasn't said "started" yet: 0:00, "Starting now…".
      name: "Starting",
      render: () => <From ms={-1_000} />,
      check: (page) => expect(page.querySelector("[data-digits]")?.textContent).toBe("0:00"),
    },
    {
      // No server clock yet (before the first pong): the start's date and time, no countdown.
      name: "NoOffset",
      render: () => <From ms={5 * HOUR} serverOffsetMs={null} />,
      check: (page) => {
        expect(page.querySelector('[role="timer"]')).toBeNull();
        expect(page.querySelector('[data-countdown="date"]')?.textContent).toMatch(/\d/);
      },
    },
  ]);
});
