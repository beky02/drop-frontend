import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NO_TIME } from "../../hooks/use-now";
import { renderIntl } from "../../test/render";
import { ClockPanel } from "./ClockPanel";

const KINDS = [
  ["WARMUP", 120, "Warm-up · resets to 2:00", false],
  ["HEATING", 90, "Heating · resets to 1:30", false],
  ["HOT", 60, "Hot · resets to 1:00", false],
  ["FINAL", 30, "Final · resets to 0:30", true],
  ["LAST", 10, "Last call · resets to 0:10", true],
] as const;
const SIZES = [
  ["card", "text-clock-card"],
  ["live", "text-clock-live"],
] as const;
/** AC2: every kind in both sizes. */
const CASES = KINDS.flatMap(([kind, resetS, phase, red]) =>
  SIZES.map(([size, sizeClass]) => ({ kind, resetS, phase, red, size, sizeClass })),
);

const timer = () => screen.getByRole("timer", { name: "Time left" });
const panel = (container: HTMLElement) => container.querySelector("[data-panel]")!;
const phaseLine = (container: HTMLElement) => container.querySelector("[data-phase]")!;

describe("ClockPanel", () => {
  it("covers 5 kinds × 2 sizes", () => {
    expect(CASES).toHaveLength(10);
  });

  it.each(CASES)(
    "$kind, $size: red only in FINAL and LAST; the word with the reset; tabular digits",
    ({ kind, resetS, phase, red, size, sizeClass }) => {
      const { container } = renderIntl(
        <ClockPanel size={size} remainingMs={47_000} phaseKind={kind} resetS={resetS} />,
      );
      expect(timer()).toHaveTextContent("0:47");
      expect(timer()).toHaveClass("tabular-nums", sizeClass);
      if (red) {
        expect(panel(container)).toHaveClass("bg-red");
        expect(panel(container)).toHaveAttribute("data-panel", "final");
        expect(timer()).toHaveClass("text-white");
        expect(timer()).not.toHaveClass("text-indigo");
      } else {
        expect(panel(container)).not.toHaveClass("bg-red");
        expect(panel(container)).toHaveClass(size === "card" ? "bg-white" : "bg-paper");
        expect(timer()).toHaveClass("text-indigo");
        expect(timer()).not.toHaveClass("text-white");
      }
      expect(phaseLine(container).textContent).toBe(phase);
      expect(phaseLine(container)).toHaveAttribute("data-phase", kind);
    },
  );

  it("the card floats (shadow-float) with the phase chip; live has the phase line under it", () => {
    const card = renderIntl(
      <ClockPanel size="card" remainingMs={47_000} phaseKind="HOT" resetS={60} />,
    );
    expect(panel(card.container)).toHaveClass("shadow-float", "rounded-v2-card");
    expect(phaseLine(card.container)).toHaveClass("rounded-pill");
    card.unmount();
    const live = renderIntl(
      <ClockPanel size="live" remainingMs={47_000} phaseKind="HOT" resetS={60} />,
    );
    expect(panel(live.container)).toHaveClass("rounded-pill");
    expect(phaseLine(live.container)).not.toHaveClass("rounded-pill");
  });

  it("formats with core-ts: 0:00 only at the deadline, h:mm:ss from an hour", () => {
    const { rerender } = renderIntl(
      <ClockPanel size="live" remainingMs={1} phaseKind="LAST" resetS={10} />,
    );
    expect(timer()).toHaveTextContent("0:01");
    rerender(<ClockPanel size="live" remainingMs={0} phaseKind="LAST" resetS={10} />);
    expect(timer()).toHaveTextContent("0:00");
    rerender(<ClockPanel size="live" remainingMs={3_725_000} phaseKind="WARMUP" resetS={120} />);
    expect(timer()).toHaveTextContent("1:02:05");
  });

  it("stale (a last value, not a live one): the digits dimmed and marked", () => {
    renderIntl(<ClockPanel size="card" remainingMs={37_000} phaseKind="HOT" resetS={60} stale />);
    expect(screen.getByRole("timer")).toHaveAttribute("data-stale");
    expect(screen.getByRole("timer")).toHaveClass("opacity-60");
  });

  it("no phase yet (a card before its first lobby value): the plain panel, no phase words, never red", () => {
    const { container } = renderIntl(<ClockPanel size="card" remainingMs={null} />);
    expect(screen.getByRole("timer")).not.toHaveTextContent(/\d/);
    expect(container.querySelector("[data-panel]")).toHaveAttribute("data-panel", "normal");
    expect(container.querySelector("[data-phase]")).toBeNull();
    expect(container).not.toHaveTextContent(/resets/i);
  });

  it("null in the live room: the clock's shape, no digits", () => {
    renderIntl(<ClockPanel size="live" remainingMs={null} phaseKind="HOT" resetS={60} />);
    expect(timer().textContent).toBe(NO_TIME);
    expect(timer().querySelector("[data-digits]")).toBeNull();
    expect(timer().firstElementChild).toHaveAttribute("aria-hidden", "true");
  });

  it("null on a card: 'Live now' with the blinking dot, never a blank clock (the owner, 7 Dec 2026)", () => {
    renderIntl(<ClockPanel size="card" remainingMs={null} phaseKind="HOT" resetS={60} />);
    expect(timer().textContent).toBe("Live now");
    expect(timer().querySelector("[data-digits]")).toBeNull();
    expect(timer().querySelector("[aria-hidden='true']")).toHaveClass(
      "motion-safe:animate-live-blink",
    );
  });

  it("a timer named Time left that never announces its ticks; the shown label isn't read twice", () => {
    const { container } = renderIntl(
      <ClockPanel size="card" remainingMs={47_000} phaseKind="HOT" resetS={60} />,
    );
    expect(timer()).toHaveAttribute("aria-live", "off");
    const shown = [...container.querySelectorAll("p")].find((p) => p.textContent === "Live clock");
    expect(shown).toHaveAttribute("aria-hidden", "true");
  });

  it("in Amharic: the timer's name and the phase in words", () => {
    const { container } = renderIntl(
      <ClockPanel size="live" remainingMs={7_000} phaseKind="FINAL" resetS={30} />,
      "am",
    );
    expect(screen.getByRole("timer", { name: "የቀረው ጊዜ" })).toHaveTextContent("0:07");
    expect(phaseLine(container).textContent).toBe("መጨረሻ · ወደ 0:30");
    expect(phaseLine(container)).toHaveClass("text-caption");
  });

  it('the card shows the boards\' "Live clock" label (design-match D2), the timer keeps its spoken name', () => {
    const { container, unmount } = renderIntl(
      <ClockPanel size="card" remainingMs={47_000} phaseKind="HOT" resetS={60} />,
    );
    expect(container).toHaveTextContent("Live clock");
    expect(timer()).toBeInTheDocument();
    unmount();
    renderIntl(<ClockPanel size="card" remainingMs={47_000} phaseKind="HOT" resetS={60} />, "am");
    expect(screen.getByText("የቀጥታ ሰዓት")).toHaveAttribute("aria-hidden", "true");
  });
});
