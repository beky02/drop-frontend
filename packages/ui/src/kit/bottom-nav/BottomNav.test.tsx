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
    'active="%s": aria-current="page" on that link only, an indigo tile (white icon and label) with the mint dot',
    (active) => {
      renderIntl(<BottomNav active={active} />);
      const current = screen.getByRole("link", { name: NAMES[active] });
      expect(current).toHaveAttribute("aria-current", "page");
      expect(current).toHaveClass("bg-indigo", "text-white", "font-bold", "rounded-v2-card");
      expect(current.querySelector("[data-indicator]")).toHaveClass("bg-mint");
      for (const [tab, name] of Object.entries(NAMES)) {
        if (tab === active) continue;
        const link = screen.getByRole("link", { name });
        expect(link).not.toHaveAttribute("aria-current");
        expect(link).toHaveClass("text-text-3");
        expect(link).not.toHaveClass("bg-indigo");
        expect(link.querySelector("[data-indicator]")).toBeNull();
      }
      expect(
        screen.getAllByRole("link").filter((l) => l.hasAttribute("aria-current")),
      ).toHaveLength(1);
    },
  );

  it("the mint dot sits in the column above the icon, never over it; the other tabs keep its space empty", () => {
    renderIntl(<BottomNav active="winners" />);
    for (const link of screen.getAllByRole("link")) {
      const [space, glyph] = [...link.children];
      expect(glyph!.tagName.toLowerCase()).toBe("svg");
      expect(space).toHaveClass("size-1.5", "shrink-0");
      expect(space).not.toHaveClass("absolute");
      expect(link).not.toHaveClass("relative");
    }
  });

  it("Drops is the boards' drop glyph", () => {
    renderIntl(<BottomNav active="home" />);
    const drops = screen.getByRole("link", { name: "Drops" });
    expect(drops.querySelector("path")).toHaveAttribute(
      "d",
      "M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z",
    );
  });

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
      // 50 px tiles (the boards'), over the 48 px minimum.
      expect(link).toHaveClass("h-12.5", "min-w-tap-min", "focus-ring");
    }
  });

  it("a white pill floating 12 px off the sides and the bottom (over the safe area), 4 equal 64 px slots; the page's padding clears it", () => {
    renderIntl(<BottomNav active="drops" />);
    const nav = screen.getByRole("navigation");
    expect(nav).toHaveClass(
      "fixed",
      "inset-x-s-5",
      "bottom-[calc(var(--s-5)+env(safe-area-inset-bottom))]",
    );
    expect(within(nav).getByRole("list")).toHaveClass(
      "grid",
      "grid-cols-4",
      "h-bottomnav-h",
      "rounded-lg",
      "bg-white",
      "shadow-sheet",
    );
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
