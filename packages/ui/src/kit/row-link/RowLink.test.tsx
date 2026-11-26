import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderIntl } from "../../test/render";
import type { RowLinkAnchorProps } from "./RowLink";
import { RowLink } from "./RowLink";

const Icon = () => <svg data-testid="icon" />;

describe("RowLink", () => {
  it("icon, title, sub and badge, in one link named by all its visible text", () => {
    renderIntl(
      <RowLink
        icon={<Icon />}
        title="My drops"
        sub="2 waiting · 1 live"
        badge={<span>1</span>}
        href="/me/drops/"
      />,
    );
    const link = screen.getByRole("link", { name: /^My drops/ });
    expect(link).toHaveAttribute("href", "/me/drops/");
    // WCAG 2.5.3: the visible title, sub and badge are the link's name (no aria-label over them).
    expect(link).toHaveAccessibleName(/^My drops\s?2 waiting · 1 live\s?1$/);
    expect(link).not.toHaveAttribute("aria-label");
    expect(screen.getAllByRole("link")).toHaveLength(1);
    // The icon sits in its 36 px tile on line-soft, hidden from assistive tech.
    const tile = screen.getByTestId("icon").parentElement!;
    expect(tile).toHaveClass("size-9", "bg-line-soft");
    expect(tile).toHaveAttribute("aria-hidden", "true");
    expect(link).toContainElement(tile);
  });

  it("is at least 60 px tall, with a focus ring and a decorative chevron", () => {
    renderIntl(<RowLink title="Wallet" href="/me/wallet/" />);
    const link = screen.getByRole("link", { name: "Wallet" });
    expect(link).toHaveClass("min-h-15", "focus-ring");
    const chevron = link.querySelector("svg")!;
    expect(chevron).toHaveAttribute("aria-hidden", "true");
    expect(chevron).toHaveClass("text-muted");
  });

  it("without icon, sub and badge: the title and the chevron only", () => {
    renderIntl(<RowLink title="Wallet" href="/me/wallet/" />);
    const link = screen.getByRole("link", { name: "Wallet" });
    expect(link.querySelectorAll("svg")).toHaveLength(1);
    expect(link.querySelector(".bg-line-soft")).toBeNull();
  });

  it("renders through the app's router link", () => {
    function RouterLink({ children, ...props }: RowLinkAnchorProps) {
      return (
        <a data-router="" {...props}>
          {children}
        </a>
      );
    }
    renderIntl(<RowLink title="Wallet" href="/me/wallet/" Link={RouterLink} />);
    expect(screen.getByRole("link", { name: "Wallet" })).toHaveAttribute("data-router");
  });

  it("in Amharic", () => {
    renderIntl(<RowLink title="የኔ ጨረታዎች" sub="2 በመጠባበቅ ላይ" href="/me/drops/" />, "am");
    expect(screen.getByRole("link", { name: /^የኔ ጨረታዎች/ })).toHaveAttribute("href", "/me/drops/");
    expect(screen.getByText("የኔ ጨረታዎች")).toHaveClass("text-v2-body");
    expect(screen.getByText("2 በመጠባበቅ ላይ")).toHaveClass("text-caption");
  });
});
