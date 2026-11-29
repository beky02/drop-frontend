import { formatCountdown } from "@drop/core-ts";
import { useT } from "@drop/i18n";
import { fireEvent, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { DropCard, type CardLinkProps } from "./DropCard";

type Props = ComponentProps<typeof DropCard>;
// A button card by default; `{ onAction: undefined, href }` makes it a link card (the props are a union).
const card = (props: Partial<Props> = {}): Props =>
  ({
    name: "Galaxy A17",
    imageUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E",
    badge: "8:00 PM",
    joinedCount: 2140,
    entryFeeSantim: 1000,
    action: "join",
    onAction: () => {},
    ...props,
  }) as Props;

describe("DropCard", () => {
  it("join shows the entry fee from santim on the button: Join · ETB 10", () => {
    const onAction = vi.fn();
    renderIntl(<DropCard {...card({ onAction })} />);
    fireEvent.click(screen.getByRole("button", { name: "Join · ETB 10" }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it("the fee is formatted, never rounded: Join · ETB 10.50 and Join · ETB 1,250", () => {
    const { rerender } = renderIntl(<DropCard {...card({ entryFeeSantim: 1050 })} />);
    expect(screen.getByRole("button", { name: "Join · ETB 10.50" })).toBeInTheDocument();
    rerender(<DropCard {...card({ entryFeeSantim: 125000 })} />);
    expect(screen.getByRole("button", { name: "Join · ETB 1,250" })).toBeInTheDocument();
  });

  it("an entry of 0 is Join · Free, never ETB 0 (design-spec §8.5)", () => {
    renderIntl(<DropCard {...card({ entryFeeSantim: 0 })} />);
    expect(screen.getByRole("button", { name: "Join · Free" })).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent("ETB 0");
  });

  it("in Amharic too: the fee and Free", () => {
    const { rerender } = renderIntl(<DropCard {...card()} />, "am");
    expect(screen.getByRole("button", { name: "ይቀላቀሉ · ETB 10" })).toBeInTheDocument();
    rerender(<DropCard {...card({ entryFeeSantim: 0 })} />);
    expect(screen.getByRole("button", { name: "ይቀላቀሉ · ነፃ" })).toBeInTheDocument();
    expect(screen.getByText("2,140 ተቀላቅለዋል")).toBeInTheDocument();
  });

  it("the joined count is grouped: 2,140 joined", () => {
    renderIntl(<DropCard {...card()} />);
    expect(screen.getByText("2,140 joined")).toBeInTheDocument();
  });

  it("enter and joined show their label, no price, and call onAction; joined is the quiet look with a check", () => {
    const onAction = vi.fn();
    // Two cards, not one re-rendered: the same button would latch the second tap (a double tap is one action).
    const { unmount } = renderIntl(<DropCard {...card({ action: "enter", onAction })} />);
    fireEvent.click(screen.getByRole("button", { name: "Enter live" }));
    unmount();
    renderIntl(<DropCard {...card({ action: "joined", onAction })} />);
    const joined = screen.getByRole("button", { name: "Joined" });
    expect(joined).toHaveClass("bg-surface");
    expect(joined.querySelector("svg")).not.toBeNull();
    fireEvent.click(joined);
    expect(onAction).toHaveBeenCalledTimes(2);
    expect(document.body).not.toHaveTextContent("ETB");
  });

  it("busy locks the button with aria-busy; a tap does nothing", () => {
    const onAction = vi.fn();
    renderIntl(<DropCard {...card({ onAction, busy: true })} />);
    // TalkBack ignores aria-busy: the busy label is read with the price (A1).
    const button = screen.getByRole("button", { name: "Join · ETB 10 Please wait…" });
    expect(button).toHaveAttribute("aria-busy", "true");
    fireEvent.click(button);
    expect(onAction).not.toHaveBeenCalled();
  });

  it("the button is described by the drop's name, so a list of buttons says which drop", () => {
    renderIntl(<DropCard {...card()} />);
    expect(screen.getByRole("button", { name: "Join · ETB 10" })).toHaveAccessibleDescription(
      "Galaxy A17",
    );
  });

  it("only https (or inline data) photos load, with no referrer; the first card can load eagerly", () => {
    const { rerender } = renderIntl(
      <DropCard {...card({ imageUrl: "https://cdn.drop.test/a.svg" })} />,
    );
    const img = () => document.querySelector("img");
    expect(img()).toHaveAttribute("referrerpolicy", "no-referrer");
    expect(img()).toHaveAttribute("loading", "lazy");
    rerender(<DropCard {...card({ imageUrl: "https://cdn.drop.test/a.svg", priority: true })} />);
    expect(img()).toHaveAttribute("loading", "eager");
    expect(img()).toHaveAttribute("fetchpriority", "high");
    for (const bad of ["http://cdn.drop.test/a.jpg", "javascript:alert(1)", "not a url", ""]) {
      rerender(<DropCard {...card({ imageUrl: bad })} />);
      expect(img()).toBeNull();
      expect(screen.getByRole("heading", { name: "Galaxy A17" })).toBeInTheDocument();
    }
  });

  it("the name heads the card, the image is decorative, and a live drop's badge has the live dot", () => {
    const { rerender } = renderIntl(<DropCard {...card({ badge: "0:47", live: true })} />);
    const article = screen.getByRole("article", { name: "Galaxy A17" });
    expect(within(article).getByRole("heading", { name: "Galaxy A17" })).toBeInTheDocument();
    expect(article.querySelector("img")).toHaveAttribute("alt", "");
    expect(within(article).getByText("0:47")).toBeInTheDocument();
    expect(article.querySelector("[data-live-dot]")).not.toBeNull();
    rerender(<DropCard {...card()} />);
    expect(document.querySelector("[data-live-dot]")).toBeNull();
  });

  describe("as a link (the action navigates: a11y A6)", () => {
    const AppLink = ({ href, children, ...rest }: CardLinkProps) => (
      <a data-app-link href={href} {...rest}>
        {children}
      </a>
    );

    it("renders the action as the app's link with the button's label and look, described by the name", () => {
      renderIntl(
        <DropCard {...card({ onAction: undefined, href: "/drop/?id=d1", Link: AppLink })} />,
      );
      const link = screen.getByRole("link", { name: "Join · ETB 10" });
      expect(link).toHaveAttribute("href", "/drop/?id=d1");
      expect(link).toHaveAttribute("data-app-link");
      expect(link).toHaveClass("bg-mint", "min-h-13");
      expect(link).toHaveAccessibleDescription("Galaxy A17");
      expect(screen.queryByRole("button")).toBeNull();
    });

    it("enter, joined and result keep their labels; joined and result are the quiet look", () => {
      const at = (action: Props["action"]) =>
        card({ onAction: undefined, action, href: "/drop/live/?id=d1", Link: AppLink });
      const { rerender } = renderIntl(<DropCard {...at("enter")} />);
      expect(screen.getByRole("link", { name: "Enter live" })).toHaveClass("bg-mint");
      rerender(<DropCard {...at("joined")} />);
      expect(screen.getByRole("link", { name: "Joined" })).toHaveClass("bg-surface");
      rerender(<DropCard {...at("result")} />);
      expect(screen.getByRole("link", { name: "See result" })).toHaveClass("bg-surface");
      expect(document.body).not.toHaveTextContent("ETB");
    });

    it("a plain <a> without the app's Link; only an internal path is linked", () => {
      const { rerender } = renderIntl(
        <DropCard {...card({ onAction: undefined, href: "/drop/?id=d1" })} />,
      );
      expect(screen.getByRole("link", { name: "Join · ETB 10" }).tagName).toBe("A");
      // A tab, CR or LF is stripped by the URL parser: "/\t/evil.test" would resolve to //evil.test (review SEC1).
      for (const bad of [
        "//evil.test/x",
        "https://evil.test",
        "javascript:alert(1)",
        "drop",
        "/\t/evil.test",
        "/\r//evil.test",
        "/\n\\evil.test",
        "/ /evil.test",
      ]) {
        rerender(<DropCard {...card({ onAction: undefined, href: bad as `/${string}` })} />);
        expect(screen.queryByRole("link")).toBeNull();
        expect(screen.getByRole("heading", { name: "Galaxy A17" })).toBeInTheDocument();
      }
    });
  });

  it("result reads See result (Amharic too) and calls onAction", () => {
    const onAction = vi.fn();
    const { unmount } = renderIntl(<DropCard {...card({ action: "result", onAction })} />);
    fireEvent.click(screen.getByRole("button", { name: "See result" }));
    expect(onAction).toHaveBeenCalledTimes(1);
    unmount();
    renderIntl(<DropCard {...card({ action: "result" })} />, "am");
    expect(screen.getByRole("button", { name: "ውጤቱን ይመልከቱ" })).toBeInTheDocument();
  });

  it("details reads See details (a postponed drop: no price, the quiet look), Amharic too (F04b)", () => {
    const { unmount } = renderIntl(
      <DropCard {...card({ action: "details", onAction: undefined, href: "/drop/?id=x" })} />,
    );
    const link = screen.getByRole("link", { name: "See details" });
    expect(link).toHaveAttribute("href", "/drop/?id=x");
    expect(link).toHaveClass("bg-surface");
    expect(screen.getByRole("article").textContent).not.toContain("ETB");
    unmount();
    renderIntl(<DropCard {...card({ action: "details" })} />, "am");
    expect(screen.getByRole("button", { name: "ዝርዝሩን ይመልከቱ" })).toBeInTheDocument();
  });

  it("the name is indigo text (design-spec §2), an h3 unless the page asks for an h2 (review D1, A3)", () => {
    const { rerender } = renderIntl(<DropCard {...card()} />);
    const heading = screen.getByRole("heading", { name: "Galaxy A17" });
    expect(heading.tagName).toBe("H3");
    expect(heading).toHaveClass("text-indigo");
    rerender(<DropCard {...card({ headingLevel: 2 })} />);
    expect(screen.getByRole("heading", { level: 2, name: "Galaxy A17" })).toHaveClass(
      "text-indigo",
    );
  });

  it("the badge's clock icon can be left out (an ended or paused drop isn't counting toward anything)", () => {
    const { rerender } = renderIntl(<DropCard {...card({ badge: "Cancelled" })} />);
    const badge = () => screen.getByText("Cancelled").closest("span")!;
    expect(badge().querySelector("svg")).not.toBeNull();
    rerender(<DropCard {...card({ badge: "Cancelled", badgeIcon: "none" })} />);
    expect(badge().querySelector("svg")).toBeNull();
    expect(document.querySelector("[data-live-dot]")).toBeNull();
  });
});

/** A stand-in product photo, inline so the checks need no network. */
const PHOTO = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 160"><rect width="320" height="160" fill="#E6E9F1"/><rect x="128" y="20" width="64" height="120" rx="10" fill="#2C2B57"/><rect x="134" y="30" width="52" height="96" rx="4" fill="#7FE9CF"/></svg>',
)}`;

/** Galaxy A17 on Home: entry ETB 10 (1000 santim), 2,140 joined; upcoming unless `live`. */
function HomeCard(props: Partial<Props>) {
  const t = useT("detail");
  const upcoming = (
    <>
      {t("toStart")} <span>{formatCountdown(18_870_000)}</span>
    </>
  );
  // A button card unless the state passes `{ onAction: undefined, href }` (the props are a union).
  const merged = {
    name: "Galaxy A17",
    imageUrl: PHOTO,
    badge: props.live ? formatCountdown(47_000) : upcoming,
    joinedCount: 2140,
    entryFeeSantim: 1000,
    action: "join",
    onAction: () => {},
    ...props,
  } as Props;
  return <DropCard {...merged} />;
}

/** An ended drop on Home's Results tab: "Ended Nov 18", no clock icon (it counts toward nothing). */
function ResultCard() {
  const t = useT("home");
  return <HomeCard action="result" badge={t("endedOn", { date: "Nov 18" })} badgeIcon="none" />;
}

/** A postponed drop (F04b, plan gate G2): "Postponed", no clock icon, and a quiet "See details" instead of a price. */
function DetailsCard() {
  const t = useT("home");
  return <HomeCard action="details" badge={t("postponed")} badgeIcon="none" />;
}

describe("DropCard's states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "Join",
      render: () => <HomeCard />,
      check: (page) =>
        expect(page.querySelector("article button:not([aria-busy])")?.textContent).toMatch(
          /^\S.* · ETB 10$/,
        ),
    },
    {
      name: "JoinFree",
      render: () => <HomeCard entryFeeSantim={0} />,
      check: (page) => expect(page.querySelector("article")?.textContent).not.toContain("ETB"),
    },
    {
      name: "Enter",
      render: () => <HomeCard live action="enter" joinedCount={1284} />,
      check: (page) => expect(page.querySelector("article [data-live-dot]")).not.toBeNull(),
    },
    {
      name: "Joined",
      render: () => <HomeCard action="joined" />,
      check: (page) => expect(page.querySelector("article button.bg-surface")).not.toBeNull(),
    },
    {
      name: "Busy",
      render: () => <HomeCard busy />,
      check: (page) =>
        expect(page.querySelector('article button[aria-busy="true"]')).not.toBeNull(),
    },
    {
      name: "Result",
      render: () => <ResultCard />,
      check: (page) =>
        expect(page.querySelector("article button.bg-surface")?.textContent).not.toContain("ETB"),
    },
    {
      name: "Details",
      render: () => <DetailsCard />,
      check: (page) =>
        expect(page.querySelector("article button.bg-surface")?.textContent).not.toContain("ETB"),
    },
    {
      // The action navigates (Home): a link styled as the button (a11y A6).
      name: "AsLink",
      render: () => (
        <HomeCard onAction={undefined} href="/drop/?id=d0000000-0000-4000-8000-000000055000" />
      ),
      check: (page) => {
        expect(page.querySelector("article button")).toBeNull();
        expect(page.querySelector('article a[href^="/drop/?id="]')?.textContent).toMatch(
          / · ETB 10$/,
        );
      },
    },
  ]);
});
