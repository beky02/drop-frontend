import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { PhaseLabel, type PhaseKind } from "./PhaseLabel";

const label = (container: HTMLElement) => container.querySelector("[data-phase]")!;

describe("PhaseLabel", () => {
  it.each([
    ["WARMUP", 120, "Warm-up · resets to 2:00"],
    ["HEATING", 90, "Heating · resets to 1:30"],
    ["HOT", 60, "Hot · resets to 1:00"],
    ["FINAL", 30, "Final · resets to 0:30"],
    ["LAST", 10, "Last call · resets to 0:10"],
  ] as const)("%s: the kind's word and the reset from resetS", (kind, resetS, text) => {
    const { container } = renderIntl(<PhaseLabel phaseKind={kind} resetS={resetS} />);
    expect(label(container).textContent).toBe(text);
  });

  it.each(["FINAL", "LAST"] as const)("%s: a white chip with red text", (kind) => {
    const { container } = renderIntl(<PhaseLabel phaseKind={kind} resetS={30} />);
    expect(label(container)).toHaveClass("bg-white", "text-red-text", "rounded-pill");
    expect(label(container)).not.toHaveClass("bg-paper");
  });

  it.each(["WARMUP", "HEATING", "HOT"] as const)("%s: a grey chip", (kind: PhaseKind) => {
    const { container } = renderIntl(<PhaseLabel phaseKind={kind} resetS={60} />);
    expect(label(container)).toHaveClass("bg-paper", "text-text-2", "inset-shadow-ring-1");
    expect(label(container)).not.toHaveClass("text-red-text");
  });

  it("the line under the live clock: grey, red in FINAL and LAST, no chip", () => {
    const hot = renderIntl(<PhaseLabel phaseKind="HOT" resetS={60} look="line" />);
    expect(label(hot.container)).toHaveClass("text-text-3");
    expect(label(hot.container)).not.toHaveClass("rounded-pill", "bg-paper");
    hot.unmount();
    const last = renderIntl(<PhaseLabel phaseKind="LAST" resetS={10} look="line" />);
    expect(label(last.container)).toHaveClass("text-red-text");
    expect(label(last.container)).not.toHaveClass("bg-white");
  });

  it("in Amharic, at caption size (13 px)", () => {
    const { container } = renderIntl(<PhaseLabel phaseKind="LAST" resetS={10} />, "am");
    expect(label(container).textContent).toBe("የመጨረሻ ጥሪ · ወደ 0:10");
    expect(label(container)).toHaveClass("text-caption");
  });
});
