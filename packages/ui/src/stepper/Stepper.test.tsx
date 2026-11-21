import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { Stepper } from "./Stepper";

const STEPS = [
  { label: "We call you" },
  { label: "We agree a delivery time and place", detail: "Sat 22 Nov · Bole" },
  { label: "You show an ID and receive the prize" },
];

describe("Stepper", () => {
  it("an ordered list: done steps say Done, the current step is aria-current=step, the rest are to do", () => {
    renderIntl(<Stepper steps={STEPS} current={1} />);
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(screen.getByRole("list").tagName).toBe("OL");
    expect(items.map((item) => item.getAttribute("aria-current"))).toEqual([null, "step", null]);
    expect(items[0]).toHaveTextContent("Done, We call you");
    // The punctuation is the message's (Amharic uses its own comma), not the code's.
    expect(items[0]?.querySelector(".sr-only")?.textContent).toBe("Done, ");
    expect(items[1]).not.toHaveTextContent("Done");
    expect(items[2]).not.toHaveTextContent("Done");
    expect(items[1]).toHaveTextContent("Sat 22 Nov · Bole");
    expect(items.map((item) => item.dataset.state)).toEqual(["done", "current", "todo"]);
  });

  it("current = the number of steps: every step done, none current", () => {
    renderIntl(<Stepper steps={STEPS} current={3} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((item) => item.dataset.state)).toEqual(["done", "done", "done"]);
    expect(document.querySelector("[aria-current]")).toBeNull();
  });

  it("the first step current: nothing done yet; Done is read in Amharic", () => {
    const { rerender } = renderIntl(<Stepper steps={STEPS} current={0} />, "am");
    expect(screen.getAllByRole("listitem").map((item) => item.dataset.state)).toEqual([
      "current",
      "todo",
      "todo",
    ]);
    expect(document.body).not.toHaveTextContent("ተጠናቋል");
    rerender(<Stepper steps={STEPS} current={1} />);
    expect(screen.getAllByRole("listitem")[0]).toHaveTextContent("ተጠናቋል፣ We call you");
  });
});
