import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { PhaseBadge } from "./PhaseBadge";

describe("PhaseBadge", () => {
  it("the phase's dot, name and reset: Hot · 1:00", () => {
    const { container } = renderIntl(<PhaseBadge phaseIndex={2} resetS={60} />);
    expect(container.textContent).toBe("Hot · 1:00");
    expect(container.querySelector('[aria-hidden="true"]')).toHaveClass("bg-amber-text");
  });

  it("Final · 0:30, Warm-up · 5:00, and in Amharic", () => {
    const { container, unmount } = renderIntl(<PhaseBadge phaseIndex={3} resetS={30} />);
    expect(container.textContent).toBe("Final · 0:30");
    unmount();
    const am = renderIntl(<PhaseBadge phaseIndex={0} resetS={300} />, "am");
    expect(am.container.textContent).toBe("ማሟሟቂያ · 5:00");
  });

  it("Last call (a fifth phase) reads as Final until F27/F28: Final · 0:10, Final's dot", () => {
    const { container } = renderIntl(<PhaseBadge phaseIndex={4} resetS={10} />);
    expect(container.textContent).toBe("Final · 0:10");
    expect(container.querySelector('[aria-hidden="true"]')).toHaveClass("bg-red");
  });
});

describe("PhaseBadge's states (were stories, F38)", () => {
  itRendersEachState([
    {
      // The app bar's badge in each phase, with PRD §4.3's resets: 5:00, 3:00, 1:00, 0:30.
      name: "All",
      render: () => (
        <div className="flex flex-col items-start gap-3 rounded-lg bg-white p-4">
          {[300, 180, 60, 30].map((resetS, phaseIndex) => (
            <PhaseBadge key={phaseIndex} phaseIndex={phaseIndex} resetS={resetS} />
          ))}
        </div>
      ),
      // `.rounded-lg` is the wrapper div above (not the badge's own class): its spans are the four badges.
      check: (page) =>
        expect(
          [...page.querySelectorAll(".rounded-lg > span")].map(
            (b) => b.textContent?.split(" · ")[1],
          ),
        ).toEqual(["5:00", "3:00", "1:00", "0:30"]),
    },
  ]);
});
