import { fireEvent, screen, within } from "@testing-library/react";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { DropCard } from "./DropCard";

type Props = ComponentProps<typeof DropCard>;
const card = (props: Partial<Props> = {}): Props => ({
  name: "Galaxy A17",
  imageUrl: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E",
  badge: "8:00 PM",
  joinedCount: 2140,
  entryFeeSantim: 1000,
  action: "join",
  onAction: () => {},
  ...props,
});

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
});
