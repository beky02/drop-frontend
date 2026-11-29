import { useT } from "@drop/i18n";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "../button/Button";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { LimitBar } from "./LimitBar";

const bar = (container: HTMLElement) => container.querySelector<HTMLElement>("[data-limit-fill]");

describe("LimitBar", () => {
  it("the limit and the spend against it, from santim; the bar is decorative", () => {
    const { container } = renderIntl(
      <LimitBar title="Daily limit" period="day" spentSantim={15000} limitSantim={30000} />,
    );
    expect(screen.getByRole("heading", { name: "Daily limit" })).toBeInTheDocument();
    expect(screen.getByText("ETB 300")).toBeInTheDocument();
    expect(screen.getByText("ETB 150 of ETB 300 today")).toHaveClass("text-v1-secondary");
    expect(bar(container)?.style.width).toBe("50%");
    expect(bar(container)?.parentElement).toHaveAttribute("aria-hidden", "true");
    expect(bar(container)).toHaveClass("bg-indigo");
  });

  it("amber from 80 % of the limit, red at it (as SpendBar's today line); a 0 limit is reached", () => {
    const { container, rerender } = renderIntl(
      <LimitBar title="Daily limit" period="day" spentSantim={24000} limitSantim={30000} />,
    );
    expect(screen.getByText("ETB 240 of ETB 300 today")).toHaveClass("text-outbid");
    expect(bar(container)).toHaveClass("bg-outbid");
    rerender(<LimitBar title="Daily limit" period="day" spentSantim={23900} limitSantim={30000} />);
    expect(screen.getByText("ETB 239 of ETB 300 today")).toHaveClass("text-v1-secondary");
    rerender(<LimitBar title="Daily limit" period="day" spentSantim={30000} limitSantim={30000} />);
    expect(screen.getByText("ETB 300 of ETB 300 today")).toHaveClass("text-phase-4");
    expect(bar(container)).toHaveClass("bg-phase-4");
    expect(bar(container)?.style.width).toBe("100%");
    rerender(<LimitBar title="Daily limit" period="day" spentSantim={0} limitSantim={0} />);
    expect(screen.getByText("ETB 0 of ETB 0 today")).toHaveClass("text-phase-4");
    expect(bar(container)?.style.width).toBe("100%");
  });

  it("the month's copy, a pending raise and the caller's action", () => {
    renderIntl(
      <LimitBar
        title="Monthly limit"
        period="month"
        spentSantim={125000}
        limitSantim={200000}
        pending="Rises to ETB 2,000 on Nov 25, 8:00 PM"
        action={<button type="button">Change</button>}
      />,
    );
    expect(screen.getByText("ETB 1,250 of ETB 2,000 this month")).toBeInTheDocument();
    expect(screen.getByText("Rises to ETB 2,000 on Nov 25, 8:00 PM")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change" })).toBeInTheDocument();
  });
});

/** F5's daily card: ETB 80 of the default ETB 300 (santim from the API), with its Change button. */
function DailyLimit() {
  const t = useT("limits");
  return (
    <LimitBar
      title={t("dailyTitle")}
      period="day"
      spentSantim={8000}
      limitSantim={30000}
      action={
        <Button variant="secondary" size="md">
          {t("change")}
        </Button>
      }
    />
  );
}

/** From 80 % of the limit: amber (ETB 246 of ETB 300). */
function NearLimit() {
  const t = useT("limits");
  return <LimitBar title={t("dailyTitle")} period="day" spentSantim={24600} limitSantim={30000} />;
}

/** At the limit: red. */
function AtLimit() {
  const t = useT("limits");
  return <LimitBar title={t("dailyTitle")} period="day" spentSantim={30000} limitSantim={30000} />;
}

/** The monthly card with a pending raise (the caller formats the API's pending value and time). */
function PendingRaise() {
  const t = useT("limits");
  return (
    <LimitBar
      title={t("monthlyTitle")}
      period="month"
      spentSantim={125000}
      limitSantim={150000}
      pending={t("pending", { amount: "ETB 2,000", time: "Nov 25, 8:00 PM" })}
    />
  );
}

describe("LimitBar's states (were stories, F38)", () => {
  itRendersEachState([
    { name: "Daily", render: () => <DailyLimit /> },
    { name: "Near", render: () => <NearLimit /> },
    { name: "AtLimit", render: () => <AtLimit /> },
    { name: "Pending", render: () => <PendingRaise /> },
  ]);
});
