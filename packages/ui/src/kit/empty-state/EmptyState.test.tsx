import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import { EmptyState } from "./EmptyState";

const Icon = () => <svg data-testid="icon" />;

describe("EmptyState (kit)", () => {
  it("with a CTA: icon circle, H3 title, paragraph body, the action under them", () => {
    renderIntl(
      <EmptyState
        icon={<Icon />}
        title="No drops yet"
        body="New drops appear here."
        cta={<button type="button">Try free practice</button>}
      />,
    );
    const title = screen.getByRole("heading", { level: 2, name: "No drops yet" });
    expect(title).toHaveClass("text-h3");
    expect(screen.getByText("New drops appear here.")).toHaveClass("text-v2-para", "text-text-2");
    const circle = screen.getByTestId("icon").parentElement!;
    expect(circle).toHaveAttribute("aria-hidden", "true");
    expect(circle).toHaveClass("size-18", "rounded-pill", "bg-line-soft", "*:size-8");
    expect(screen.getByRole("button", { name: "Try free practice" })).toBeInTheDocument();
    expect(title.parentElement).toHaveClass("text-center", "items-center");
  });

  it("with a secondary action under the CTA", () => {
    renderIntl(
      <EmptyState
        title="No drops yet"
        cta={<button type="button">Try free practice</button>}
        secondary={<a href="/how">How it works</a>}
      />,
    );
    const cta = screen.getByRole("button", { name: "Try free practice" });
    const secondary = screen.getByRole("link", { name: "How it works" });
    expect(cta.nextElementSibling).toBe(secondary);
    expect(cta.parentElement).toHaveClass("w-full", "flex-col");
  });

  it("without either: the title alone, no action row, no icon circle", () => {
    const { container } = renderIntl(<EmptyState title="Nothing here" />);
    expect(screen.getByRole("heading", { name: "Nothing here" })).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.querySelector('[aria-hidden="true"]')).toBeNull();
    expect(container.firstElementChild!.children).toHaveLength(1);
  });

  it("in Amharic its text is at least 13 px (H3 and paragraph styles)", () => {
    renderIntl(<EmptyState title="ከመስመር ውጭ ነዎት" body="ግንኙነትዎን ያረጋግጡ።" />, "am");
    expect(screen.getByRole("heading", { name: "ከመስመር ውጭ ነዎት" })).toHaveClass("text-h3");
    expect(screen.getByText("ግንኙነትዎን ያረጋግጡ።")).toHaveClass("text-v2-para");
  });
});
