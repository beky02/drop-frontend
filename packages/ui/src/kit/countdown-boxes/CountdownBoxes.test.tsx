import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { NO_TIME } from "../../hooks/use-now";
import { renderIntl } from "../../test/render";
import { CountdownBoxes } from "./CountdownBoxes";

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

describe("CountdownBoxes", () => {
  it("days : hrs : min : sec, each box two digits, named by the time in words", () => {
    renderIntl(<CountdownBoxes remainingMs={2 * D + 5 * H + 14 * M + 30 * S} />);
    expect(boxes()).toEqual(["02 days", "05 hrs", "14 min", "30 sec"]);
    expect(timer()).toHaveAccessibleName("2 days 5 hrs 14 min 30 sec");
    expect(timer().querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThan(0);
  });

  it("hides the days box at 0 days", () => {
    renderIntl(<CountdownBoxes remainingMs={4 * M + 12 * S} />);
    expect(boxes()).toEqual(["00 hrs", "04 min", "12 sec"]);
    expect(timer()).toHaveAccessibleName("0 hrs 4 min 12 sec");
  });

  it("rounds up to the second, as every clock (core-ts countdownParts)", () => {
    renderIntl(<CountdownBoxes remainingMs={23 * H + 59 * M + 59 * S + 1} />);
    expect(boxes()).toEqual(["01 days", "00 hrs", "00 min", "00 sec"]);
  });

  it("zero: 00 : 00 : 00", () => {
    renderIntl(<CountdownBoxes remainingMs={0} />);
    expect(boxes()).toEqual(["00 hrs", "00 min", "00 sec"]);
  });

  it("null: the boxes' shape, no digits and no name", () => {
    renderIntl(<CountdownBoxes remainingMs={null} />);
    const dashes = NO_TIME.split(":")[1];
    expect(boxes()).toEqual([`${dashes} hrs`, `${dashes} min`, `${dashes} sec`]);
    expect(timer().textContent).not.toMatch(/\d/);
    expect(timer()).not.toHaveAttribute("aria-label");
    expect(timer()).toHaveAttribute("data-countdown", "placeholder");
  });

  it("a timer that never announces its ticks; tabular indigo digits on paper", () => {
    renderIntl(<CountdownBoxes remainingMs={42 * S} />);
    expect(timer()).toHaveAttribute("aria-live", "off");
    for (const digits of timer().querySelectorAll("[data-digits]")) {
      expect(digits).toHaveClass("tabular-nums", "text-indigo", "bg-paper", "font-extrabold");
    }
  });

  it("in Amharic: the units are words, at caption size (13 px)", () => {
    renderIntl(<CountdownBoxes remainingMs={D + H + M + S} />, "am");
    expect(boxes()).toEqual(["01 ቀን", "01 ሰዓት", "01 ደቂቃ", "01 ሰከንድ"]);
    expect(timer()).toHaveAccessibleName("1 ቀን 1 ሰዓት 1 ደቂቃ 1 ሰከንድ");
    for (const box of timer().querySelectorAll("[data-unit]")) {
      expect(box.lastChild).toHaveClass("text-caption");
      expect(box.lastChild).not.toHaveClass("text-micro");
    }
  });
});
