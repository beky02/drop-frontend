import { useT } from "@drop/i18n";
import { act, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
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

  it("practice and reconnecting own their copy", () => {
    renderIntl(
      <>
        <Banner variant="practice" />
        <Banner variant="reconnecting" />
      </>,
    );
    expect(screen.getByText("Practice drop · no money, no prize")).toBeInTheDocument();
    expect(screen.getByText("Reconnecting… your bids are safe")).toBeInTheDocument();
  });

  it("the practice banner is in Amharic first", () => {
    renderIntl(<Banner variant="practice" />, "am");
    expect(screen.getByText("የልምምድ ጨረታ · ገንዘብም ሽልማትም የለም")).toBeInTheDocument();
  });
});

function PhaseBanner() {
  const t = useT("live");
  const names = useT("detail");
  // C6: what the room shows 60 s before the final phase (F06a D6).
  return (
    <Banner variant="phase">
      {t("phaseBanner", { phase: names("phases.3"), time: "1:00", reset: "0:30" })}
    </Banner>
  );
}

describe("Banner's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Phase",
      render: () => <PhaseBanner />,
      check: (page) => expect(page.querySelector('[role="alert"]')).not.toBeNull(),
    },
    { name: "Reconnecting", render: () => <Banner variant="reconnecting" /> },
    { name: "Practice", render: () => <Banner variant="practice" /> },
  ]);
});
