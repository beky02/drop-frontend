import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { BOTTOM_NAV_SPACE, BottomNav, type NavTab } from "./BottomNav";
import { type KitLinkProps } from "../link";

const NAMES: Record<NavTab, string> = {
  home: "Home",
  drops: "Drops",
  winners: "Winners",
  me: "Me",
};

describe("BottomNav", () => {
  it.each(Object.keys(NAMES) as NavTab[])(
    'active="%s": aria-current="page" on that link only, indigo with the mint dot',
    (active) => {
      renderIntl(<BottomNav active={active} />);
      const current = screen.getByRole("link", { name: NAMES[active] });
      expect(current).toHaveAttribute("aria-current", "page");
      expect(current).toHaveClass("text-indigo", "font-bold");
      expect(current.querySelector("[data-indicator]")).toHaveClass("bg-mint");
      for (const [tab, name] of Object.entries(NAMES)) {
        if (tab === active) continue;
        const link = screen.getByRole("link", { name });
        expect(link).not.toHaveAttribute("aria-current");
        expect(link).toHaveClass("text-text-3");
        expect(link.querySelector("[data-indicator]")).toBeNull();
      }
      expect(
        screen.getAllByRole("link").filter((l) => l.hasAttribute("aria-current")),
      ).toHaveLength(1);
    },
  );

  it('is the "Main" navigation landmark', () => {
    renderIntl(<BottomNav active="home" />);
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
  });

  it("4 links with icon and label, to the static export's trailing-slash pages", () => {
    renderIntl(<BottomNav active="home" />);
    const links = screen.getAllByRole("link");
    expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Drops", "/drops/"],
      ["Winners", "/winners/"],
      ["Me", "/me/"],
    ]);
    for (const link of links) {
      expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      expect(link).toHaveClass("min-h-tap-min", "min-w-tap-min", "focus-ring");
    }
  });

  it("4 equal slots, 64 px over the safe area; the page's padding clears it", () => {
    renderIntl(<BottomNav active="drops" />);
    const nav = screen.getByRole("navigation");
    expect(nav).toHaveClass("fixed", "bottom-0", "pb-[env(safe-area-inset-bottom)]");
    expect(within(nav).getByRole("list")).toHaveClass("grid", "grid-cols-4", "h-bottomnav-h");
    expect(BOTTOM_NAV_SPACE).toMatch(/^pb-\[calc\(.+env\(safe-area-inset-bottom\)\)\]$/);
  });

  it("links come from the app (packages/ui never imports Next), and its hrefs override the defaults", () => {
    const seen = vi.fn();
    function AppLink({ href, children, ...rest }: KitLinkProps) {
      seen(href);
      return (
        <a href={`#app${href}`} data-app-link {...rest}>
          {children}
        </a>
      );
    }
    renderIntl(<BottomNav active="me" Link={AppLink} hrefs={{ me: "/me/?tab=1" }} />);
    expect(seen.mock.calls.map(([href]) => href)).toEqual([
      "/",
      "/drops/",
      "/winners/",
      "/me/?tab=1",
    ]);
    expect(screen.getByRole("link", { name: "Me" })).toHaveAttribute("data-app-link");
    expect(screen.getByRole("link", { name: "Me" })).toHaveAttribute("aria-current", "page");
  });

  it("speaks Amharic, labels at 13 px (Caption, never Micro)", () => {
    renderIntl(<BottomNav active="home" />, "am");
    expect(screen.getByRole("navigation", { name: "ዋና" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "መነሻ" })).toHaveAttribute("aria-current", "page");
    for (const name of ["ጨረታዎች", "አሸናፊዎች", "እኔ"])
      expect(screen.getByRole("link", { name })).toHaveClass("text-caption");
  });
});
