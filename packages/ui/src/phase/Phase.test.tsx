import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { PhaseBadge } from "./PhaseBadge";
import { PhaseBar } from "./PhaseBar";

const segments = () => [...document.querySelectorAll<HTMLElement>("[data-segment]")];

describe("PhaseBar", () => {
  it("one segment per phase: past at 40 %, the current one wider and full, the next ones empty", () => {
    renderIntl(<PhaseBar count={4} current={2} />);
    const all = segments();
    expect(all.map((s) => s.dataset.segment)).toEqual(["past", "past", "current", "next"]);
    expect(all[0]).toHaveClass("bg-phase-1", "opacity-40", "flex-1");
    expect(all[1]).toHaveClass("bg-phase-2", "opacity-40");
    expect(all[2]).toHaveClass("bg-phase-3", "flex-[2.2]");
    expect(all[2]).not.toHaveClass("opacity-40");
    expect(all[3]).toHaveClass("bg-line", "flex-1");
  });

  it("is an image named by the current phase, in the user's language", () => {
    const { unmount } = renderIntl(<PhaseBar count={4} current={2} />);
    expect(screen.getByRole("img", { name: "Hot" })).toBeInTheDocument();
    unmount();
    renderIntl(<PhaseBar count={4} current={0} />, "am");
    expect(screen.getByRole("img", { name: "ማሟሟቂያ" })).toBeInTheDocument();
  });

  it("offline: every segment grey, the current one still wider", () => {
    renderIntl(<PhaseBar count={4} current={1} offline />);
    for (const segment of segments()) {
      expect(segment).toHaveClass("bg-offline");
      expect(segment.className).not.toMatch(/bg-phase|bg-line|opacity-40/);
    }
    expect(segments()[1]).toHaveClass("flex-[2.2]");
  });

  it("refuses a phase count or index it has no names and colours for", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderIntl(<PhaseBar count={5} current={0} />)).toThrow(RangeError);
    expect(() => renderIntl(<PhaseBar count={0} current={0} />)).toThrow(RangeError);
    expect(() => renderIntl(<PhaseBar count={4} current={4} />)).toThrow(RangeError);
    expect(() => renderIntl(<PhaseBar count={3} current={-1} />)).toThrow(RangeError);
  });
});

describe("PhaseBadge", () => {
  it("the phase's dot, name and reset: Hot · 1:00", () => {
    const { container } = renderIntl(<PhaseBadge phaseIndex={2} resetS={60} />);
    expect(container.textContent).toBe("Hot · 1:00");
    expect(container.querySelector('[aria-hidden="true"]')).toHaveClass("bg-phase-3");
  });

  it("Final · 0:30, Warm-up · 5:00, and in Amharic", () => {
    const { container, unmount } = renderIntl(<PhaseBadge phaseIndex={3} resetS={30} />);
    expect(container.textContent).toBe("Final · 0:30");
    unmount();
    const am = renderIntl(<PhaseBadge phaseIndex={0} resetS={300} />, "am");
    expect(am.container.textContent).toBe("ማሟሟቂያ · 5:00");
  });
});
