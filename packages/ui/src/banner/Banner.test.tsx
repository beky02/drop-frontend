import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REDUCED_MOTION } from "../hooks/use-reduced-motion";
import { renderIntl } from "../test/render";
import { setMedia } from "../test/setup";
import { Banner } from "./Banner";

describe("Banner", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("phase banner times out after 3 s, once, even if the parent re-renders", () => {
    const onTimeout = vi.fn();
    const { rerender } = renderIntl(
      <Banner variant="phase" onTimeout={onTimeout}>
        Final phase in 1:00.
      </Banner>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Final phase in 1:00.");
    act(() => vi.advanceTimersByTime(2000));
    // A new callback each render must not restart the 3 s.
    rerender(
      <Banner variant="phase" onTimeout={() => onTimeout()}>
        Final phase in 1:00.
      </Banner>,
    );
    act(() => vi.advanceTimersByTime(999));
    expect(onTimeout).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(1));
    expect(onTimeout).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(10_000));
    expect(onTimeout).toHaveBeenCalledTimes(1);
  });

  it("slides down, but not under reduced motion", () => {
    const { unmount } = renderIntl(<Banner variant="phase">Final phase</Banner>);
    expect(screen.getByRole("alert")).toHaveClass("motion-safe:animate-banner-in");
    unmount();
    setMedia(REDUCED_MOTION);
    renderIntl(<Banner variant="phase">Final phase</Banner>);
    expect(screen.getByRole("alert").className).not.toContain("animate-banner-in");
  });

  it("practice and reconnecting own their copy", () => {
    renderIntl(
      <>
        <Banner variant="practice" />
        <Banner variant="reconnecting" />
      </>,
    );
    expect(screen.getByText("Practice drop · no money, no prize")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Reconnecting… your bids are safe");
  });

  it("the practice banner is in Amharic first", () => {
    renderIntl(<Banner variant="practice" />, "am");
    expect(screen.getByText("የልምምድ ጨረታ · ገንዘብም ሽልማትም የለም")).toBeInTheDocument();
  });
});
