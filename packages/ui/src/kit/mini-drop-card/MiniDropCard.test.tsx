import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import type { KitLinkProps } from "../link";
import { MiniDropCard } from "./MiniDropCard";

describe("MiniDropCard", () => {
  it("the state line wraps to two lines rather than cut its amount (F26a)", () => {
    renderIntl(
      <MiniDropCard
        name="Galaxy A17"
        stateLine="Outbid · bid back ETB 10"
        tone="amber"
        href="/x"
      />,
    );
    const line = screen.getByText("Outbid · bid back ETB 10");
    expect(line).toHaveClass("line-clamp-2");
    expect(line).not.toHaveClass("truncate");
  });

  it("one link to its target, named by the name and the state line", () => {
    renderIntl(
      <MiniDropCard
        name="Samsung Galaxy A17"
        imageUrl="https://img.test/galaxy.png"
        stateLine="Outbid · bid back ETB 10"
        tone="amber"
        href="/drop/live/?id=d_1"
      />,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/drop/live/?id=d_1");
    expect(link).toHaveAccessibleName("Samsung Galaxy A17 Outbid · bid back ETB 10");
    expect(link).toHaveClass("focus-ring", "min-h-tap-min");
    expect(screen.getByText("Outbid · bid back ETB 10")).toHaveClass(
      "text-amber-text",
      "text-caption",
    );
    expect(link.querySelector("img")).toHaveAttribute("alt", "");
  });

  it("the badge line above the name; neutral state by default; the app's Link", () => {
    function AppLink(props: KitLinkProps) {
      return <a data-app-link {...props} />;
    }
    renderIntl(
      <MiniDropCard
        name="LG 55in Smart TV"
        badge={<span>Tonight 8:00 PM</span>}
        stateLine="You're in"
        href="/drop/waiting/?id=d_2"
        Link={AppLink}
      />,
    );
    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("data-app-link");
    expect(link).toHaveAccessibleName("Tonight 8:00 PM LG 55in Smart TV You're in");
    expect(screen.getByText("You're in")).toHaveClass("text-text-2");
    expect(link.querySelector("img")).toBeNull();
  });

  it("in Amharic", () => {
    renderIntl(
      <MiniDropCard
        name="Samsung Galaxy A17"
        stateLine="ገብተዋል"
        tone="green"
        href="/drop/waiting/?id=d_1"
      />,
      "am",
    );
    expect(screen.getByText("ገብተዋል")).toHaveClass("text-green-text", "text-caption");
  });
});
