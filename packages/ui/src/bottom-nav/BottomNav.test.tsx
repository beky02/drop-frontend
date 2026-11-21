import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { BOTTOM_NAV_SPACE, BottomNav, type NavLinkProps } from "./BottomNav";

const HREFS = { drops: "/", wallet: "/wallet/", settings: "/settings/" } as const;

describe("BottomNav", () => {
  it("the current item is aria-current=page with its label shown; the others are named links", () => {
    renderIntl(<BottomNav current="wallet" hrefs={HREFS} />);
    const nav = screen.getByRole("navigation");
    expect(nav).toBeInTheDocument();
    const wallet = screen.getByRole("link", { name: "Wallet" });
    expect(wallet).toHaveAttribute("aria-current", "page");
    expect(wallet).toHaveAttribute("href", "/wallet/");
    expect(screen.getByText("Wallet")).not.toHaveClass("sr-only");
    for (const name of ["Drops", "Settings"]) {
      const link = screen.getByRole("link", { name });
      expect(link).not.toHaveAttribute("aria-current");
      expect(screen.getByText(name)).toHaveClass("sr-only"); // icon only, still named
    }
    expect(screen.getAllByRole("link")).toHaveLength(3);
  });

  it("speaks Amharic by default in the app's language", () => {
    renderIntl(<BottomNav current="drops" hrefs={HREFS} />, "am");
    expect(screen.getByRole("link", { name: "ጨረታዎች" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "ዋሌት" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "ቅንብሮች" })).toBeInTheDocument();
  });

  it("links come from the app: its Link gets each href (packages/ui never imports Next)", () => {
    const seen = vi.fn();
    function AppLink({ href, children, ...rest }: NavLinkProps) {
      seen(href);
      return (
        <a href={`#app${href}`} data-app-link {...rest}>
          {children}
        </a>
      );
    }
    renderIntl(<BottomNav current="settings" hrefs={HREFS} Link={AppLink} />);
    expect(seen.mock.calls.map(([href]) => href)).toEqual(["/", "/wallet/", "/settings/"]);
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("data-app-link");
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
  });

  it("three equal slots, so an icon never moves between pages; the page's padding clears it and the safe area", () => {
    renderIntl(<BottomNav current="drops" hrefs={HREFS} />);
    // A grid of three equal columns: a wide Amharic pill can't push its neighbours (flex slots grow with content).
    expect(screen.getByRole("list")).toHaveClass("grid", "grid-cols-3");
    // 16 px above the safe area, not on it.
    expect(screen.getByRole("navigation")).toHaveClass(
      "bottom-[calc(1rem+env(safe-area-inset-bottom))]",
    );
    expect(BOTTOM_NAV_SPACE).toMatch(/^pb-\[calc\(.+env\(safe-area-inset-bottom\)\)\]$/);
  });

  it("on an inner page no item is current", () => {
    renderIntl(<BottomNav current={null} hrefs={HREFS} />);
    for (const link of screen.getAllByRole("link"))
      expect(link).not.toHaveAttribute("aria-current");
  });
});
