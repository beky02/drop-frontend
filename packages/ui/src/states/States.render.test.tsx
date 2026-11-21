import { act, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { States } from "./States";

// Counts every render of the shared Button: G6's "See my limits" button belongs to the state's layout, so if a tick
// re-rendered the whole state, it would render again (perf P1, quality Q2).
const renders = vi.hoisted(() => ({ button: 0 }));
vi.mock("../button/Button", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../button/Button")>();
  return {
    ...actual,
    Button: (props: ComponentProps<typeof actual.Button>) => {
      renders.button += 1;
      return actual.Button(props);
    },
  };
});

const NOW = Date.UTC(2026, 10, 21, 10, 0, 0);

describe("G6 render scope", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    renders.button = 0;
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("a tick re-renders only the countdown, not the state around it", () => {
    renderIntl(
      <States
        state="onBreak"
        breakUntil={new Date(NOW + 90_000).toISOString()}
        serverOffsetMs={0}
        onLimits={() => {}}
      />,
    );
    const timer = screen.getByRole("timer");
    expect(timer.textContent).toBe("1:30");
    const afterMount = renders.button;
    expect(afterMount).toBeGreaterThan(0);

    act(() => vi.advanceTimersByTime(2_000)); // 8 ticks of the 250 ms ticker
    expect(timer.textContent).toBe("1:28");
    expect(renders.button).toBe(afterMount);
  });
});
