import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { PrizeCard } from "./PrizeCard";

const text = (container: HTMLElement) => container.textContent?.replaceAll(" ", " ");

describe("PrizeCard", () => {
  it("with a code: the thumb, the name, Prize worth ETB 35,000, and the code with Details ›", () => {
    const { container } = renderIntl(
      <PrizeCard
        name="Samsung Galaxy A17, 128 GB"
        imageUrl="https://img.test/galaxy.png"
        prizeSantim={3_500_000}
        code="DR-7K2Q9"
        detailsHref="/drop/?id=d_1"
      />,
    );
    expect(text(container)).toContain("Samsung Galaxy A17, 128 GB");
    expect(text(container)).toContain("Prize worth");
    expect(text(container)).toContain("ETB 35,000");
    expect(screen.getByText("DR-7K2Q9")).toBeInTheDocument();
    const details = screen.getByRole("link", { name: "Details" });
    expect(details).toHaveAttribute("href", "/drop/?id=d_1");
    // The link's own box is the 48 px target (16 px above and below its caption line): checkScreen measures the box.
    expect(details).toHaveClass("focus-ring", "text-link", "py-4", "min-w-12");
    expect(details.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    const thumb = container.querySelector("img")!;
    expect(thumb).toHaveAttribute("alt", "");
    expect(thumb.parentElement).toHaveClass("bg-stage");
  });

  it("without a code or a link: no code line, no link", () => {
    const { container } = renderIntl(
      <PrizeCard name="LG 55in Smart TV" imageUrl={null} prizeSantim={8_500_000} />,
    );
    expect(text(container)).toContain("ETB 85,000");
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector(".text-link")).toBeNull();
  });

  it("in Amharic", () => {
    renderIntl(
      <PrizeCard
        name="Samsung Galaxy A17"
        prizeSantim={3_500_000}
        code="DR-7K2Q9"
        detailsHref="/drop/?id=d_1"
      />,
      "am",
    );
    expect(screen.getByText("የሽልማቱ ዋጋ")).toHaveClass("text-caption");
    expect(screen.getByRole("link", { name: "ዝርዝር" })).toHaveAttribute("href", "/drop/?id=d_1");
  });
});
