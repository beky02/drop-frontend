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

const dotOf = (link: HTMLElement) => link.querySelector("[data-live-dot]");

describe("BottomNav (F88: board D, the Flat bar)", () => {
  it.each(Object.keys(NAMES) as NavTab[])(
    'active="%s": aria-current="page" on that link only, indigo at 700 (design-spec §2.3; the board draws 800) with the mint line at its top; the others muted-strong at 600',
    (active) => {
      renderIntl(<BottomNav active={active} />);
      const current = screen.getByRole("link", { name: NAMES[active] });
      expect(current).toHaveAttribute("aria-current", "page");
      expect(current).toHaveClass("text-indigo", "font-bold");
      expect(current).not.toHaveClass("font-extrabold");
      expect(current).not.toHaveClass("bg-indigo", "text-white", "text-muted-strong");
      // The 34 × 3 px mint line, at the tab's top and centred on it, rounded at its bottom corners.
      const line = current.querySelector("[data-indicator]");
      expect(line).toHaveAttribute("aria-hidden", "true");
      expect(line).toHaveClass(
        "absolute",
        "inset-x-0",
        "top-0",
        "mx-auto",
        "w-8.5",
        "h-0.75",
        "rounded-b-xs",
        "bg-mint",
      );
      for (const [tab, name] of Object.entries(NAMES)) {
        if (tab === active) continue;
        const link = screen.getByRole("link", { name });
        expect(link).not.toHaveAttribute("aria-current");
        expect(link).toHaveClass("text-muted-strong", "font-semibold");
        expect(link).not.toHaveClass("text-indigo", "font-bold");
        expect(link.querySelector("[data-indicator]")).toBeNull();
      }
      expect(
        screen.getAllByRole("link").filter((l) => l.hasAttribute("aria-current")),
      ).toHaveLength(1);
    },
  );

  it("each tab's classes: a column filling its slot (icon 22 px over the label, 4 px apart), the line placed on it; e2e measures the 64 px", () => {
    renderIntl(<BottomNav active="winners" />);
    for (const link of screen.getAllByRole("link")) {
      expect(link).toHaveClass("relative", "flex-col", "gap-s-1", "min-w-tap-min", "focus-ring");
      expect(link.parentElement).toHaveClass("flex");
      expect(link.querySelector("svg")).toHaveClass("size-5.5");
      expect(link.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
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
  });

  it("a white bar flush with the bottom, full width: 64 px of tabs, 12 px and the safe area under them, the line and soft shadow on top; the page's space is the bar plus a 12 px gap", () => {
    renderIntl(<BottomNav active="drops" />);
    const nav = screen.getByRole("navigation");
    expect(nav).toHaveClass(
      "fixed",
      "inset-x-0",
      "bottom-0",
      "bg-white",
      "pb-[calc(var(--s-5)+env(safe-area-inset-bottom))]",
      "shadow-[0_-1px_0_var(--c-line),0_-8px_24px_rgba(27,26,58,0.05)]",
    );
    expect(nav).not.toHaveClass("rounded-lg", "shadow-sheet", "inset-x-s-5");
    // Four equal slots in a row 420 px at most (05 §3's widest frame), 8 px in from the sides.
    expect(within(nav).getByRole("list")).toHaveClass(
      "grid",
      "grid-cols-4",
      "h-bottomnav-h",
      "max-w-[420px]",
      "mx-auto",
      "px-s-3",
    );
    // The page's space is the bar's own parts (--bottomnav-h + --s-5 + the safe area, as above) and a --s-5 gap over
    // it; e2e (shell.spec) measures that the last row clears the bar.
    expect(BOTTOM_NAV_SPACE).toBe(
      "pb-[calc(var(--bottomnav-h)+var(--s-5)*2+env(safe-area-inset-bottom))]",
    );
  });

  it("the live dot: on Drops only, and only when `live`; 8 px red with a 2 px white ring at the icon's top right, hidden from screen readers", () => {
    const { rerender } = renderIntl(<BottomNav active="home" />);
    for (const link of screen.getAllByRole("link")) expect(dotOf(link)).toBeNull();
    rerender(<BottomNav active="home" live />);
    for (const link of screen.getAllByRole("link")) {
      if (link.textContent === "Drops") continue;
      expect(dotOf(link)).toBeNull();
    }
    const dot = dotOf(screen.getByRole("link", { name: "Drops" }));
    expect(dot).toHaveAttribute("aria-hidden", "true");
    expect(dot).toHaveClass(
      "absolute",
      "-right-0.75",
      "-top-0.5",
      "size-2",
      "rounded-pill",
      "bg-red",
      "ring-2",
      "ring-white",
    );
    // On the icon's box, beside the glyph.
    expect(dot!.parentElement).toHaveClass("relative");
    expect(dot!.parentElement!.querySelector("svg")).not.toBeNull();
    // The link's name stays "Drops" (the dot says nothing to a screen reader).
    expect(screen.getByRole("link", { name: "Drops" })).toBeInTheDocument();
  });

  it("the dot stays on Drops when Drops is the current tab", () => {
    renderIntl(<BottomNav active="drops" live />);
    expect(dotOf(screen.getByRole("link", { name: "Drops" }))).not.toBeNull();
  });

  it("the dot blinks only under motion-safe: no other animation class, so reduced motion keeps it still", () => {
    renderIntl(<BottomNav active="home" live />);
    const dot = dotOf(screen.getByRole("link", { name: "Drops" }))!;
    const animations = [...dot.classList].filter((name) => name.includes("animate"));
    expect(animations).toEqual(["motion-safe:animate-live-blink"]);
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

  it("speaks Amharic; labels are Micro, which Amharic sets at 13/20 (English 12/16, the floor nearest the board's 11)", () => {
    renderIntl(<BottomNav active="home" />, "am");
    expect(screen.getByRole("navigation", { name: "ዋና" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "መነሻ" })).toHaveAttribute("aria-current", "page");
    for (const name of ["መነሻ", "ጨረታዎች", "አሸናፊዎች", "እኔ"])
      expect(screen.getByRole("link", { name })).toHaveClass("text-micro");
  });
});
