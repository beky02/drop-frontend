import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { CounterBoxes } from "./CounterBoxes";

const S = 1000;
const M = 60 * S;
const H = 60 * M;
const D = 24 * H;

const timer = () => screen.getByRole("timer");
/** Each box as "value unit", in order. */
const boxes = () =>
  [...timer().querySelectorAll("[data-unit]")].map(
    (box) => `${box.querySelector("[data-digits]")!.textContent} ${box.lastChild!.textContent}`,
  );

// F77 AC2: V3's counter on the Home cards (FRONTEND §5.4): 3 boxes, days · hrs · min from one day out, else
// hrs · min · sec, two digits each.
describe("CounterBoxes", () => {
  it("days · hrs · min from one day out, two digits each, named by the time in words", () => {
    renderIntl(<CounterBoxes remainingMs={1 * D + 4 * H + 44 * M + 10 * S} />);
    expect(boxes()).toEqual(["01 days", "04 hrs", "44 min"]);
    expect(timer()).toHaveAccessibleName("1 days 4 hrs 44 min");
    expect(timer()).toHaveAttribute("aria-live", "off");
  });

  it("switches to hrs · min · sec under one day", () => {
    renderIntl(<CounterBoxes remainingMs={D - S} />);
    expect(boxes()).toEqual(["23 hrs", "59 min", "59 sec"]);
  });

  it("one day exactly is days · hrs · min", () => {
    renderIntl(<CounterBoxes remainingMs={D} />);
    expect(boxes()).toEqual(["01 days", "00 hrs", "00 min"]);
  });

  it("ticks: each second's value, rounded up like every clock", () => {
    const { rerender } = renderIntl(<CounterBoxes remainingMs={5 * H + 14 * M + 30 * S} />);
    expect(boxes()).toEqual(["05 hrs", "14 min", "30 sec"]);
    rerender(<CounterBoxes remainingMs={5 * H + 14 * M + 29 * S + 1} />);
    expect(boxes()).toEqual(["05 hrs", "14 min", "30 sec"]);
    rerender(<CounterBoxes remainingMs={5 * H + 14 * M + 29 * S} />);
    expect(boxes()).toEqual(["05 hrs", "14 min", "29 sec"]);
  });

  it("at 0 reads 00 · 00 · 00", () => {
    renderIntl(<CounterBoxes remainingMs={0} />);
    expect(boxes()).toEqual(["00 hrs", "00 min", "00 sec"]);
  });

  it("before a time to count from: the boxes' shape, never a countdown", () => {
    renderIntl(<CounterBoxes remainingMs={null} />);
    expect(boxes()).toEqual(["–– hrs", "–– min", "–– sec"]);
    expect(timer()).not.toHaveAccessibleName();
    expect(timer()).toHaveAttribute("data-countdown", "placeholder");
  });

  it("speaks Amharic", () => {
    renderIntl(<CounterBoxes remainingMs={2 * H} />, "am");
    expect(boxes()[0]).toBe("02 ሰዓት");
  });
});
