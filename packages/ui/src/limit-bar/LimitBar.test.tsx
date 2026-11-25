import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../test/render";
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
