import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { KitLinkProps } from "../bottom-nav/BottomNav";
import { renderIntl } from "../../test/render";
import { BackBar } from "./BackBar";

describe("BackBar", () => {
  it("the title is the screen's h1, in the 56 px bar", () => {
    renderIntl(<BackBar title="Wallet" backTo="/me/" />);
    expect(screen.getByRole("heading", { level: 1, name: "Wallet" })).toHaveClass("text-h3");
    expect(screen.getByRole("banner")).toHaveClass("h-backbar-h", "bg-white");
  });

  it('the back link goes to backTo, named "Back", with a 48 px hit area', () => {
    renderIntl(<BackBar title="Wallet" backTo="/me/" />);
    const back = screen.getByRole("link", { name: "Back" });
    expect(back).toHaveAttribute("href", "/me/");
    expect(back).toHaveClass("min-h-tap-min", "min-w-tap-min", "focus-ring");
    expect(back.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
  });

  it("an optional right slot (Mark all read), after the title", () => {
    const { rerender } = renderIntl(<BackBar title="Notifications" backTo="/" />);
    expect(screen.queryByRole("button")).toBeNull();
    rerender(
      <BackBar
        title="Notifications"
        backTo="/"
        right={<button type="button">Mark all read</button>}
      />,
    );
    const right = screen.getByRole("button", { name: "Mark all read" });
    expect(screen.getByRole("heading").compareDocumentPosition(right)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it("goes back through the app's Link", () => {
    function AppLink({ children, ...rest }: KitLinkProps) {
      return (
        <a data-app-link {...rest}>
          {children}
        </a>
      );
    }
    renderIntl(<BackBar title="Wallet" backTo="/me/" Link={AppLink} />);
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("data-app-link");
  });

  it("speaks Amharic", () => {
    renderIntl(<BackBar title="ዋሌት" backTo="/me/" />, "am");
    expect(screen.getByRole("link", { name: "ተመለስ" })).toHaveAttribute("href", "/me/");
    expect(screen.getByRole("heading", { name: "ዋሌት" })).toBeInTheDocument();
  });
});
