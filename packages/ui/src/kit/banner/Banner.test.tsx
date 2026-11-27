import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { renderIntl } from "../../test/render";
import { Banner, type BannerTone } from "./Banner";
import { type KitLinkProps } from "../link";

const TONES: [BannerTone, string[]][] = [
  ["info", ["bg-indigo-tint", "text-indigo"]],
  ["warn", ["bg-amber-tint", "text-amber-text"]],
  ["error", ["bg-red-tint", "text-red-text"]],
  ["offline", ["bg-paper", "border-line", "text-text-2"]],
];
const CASES = TONES.flatMap(([tone, classes]) => [
  [tone, classes, false] as const,
  [tone, classes, true] as const,
]);

const banner = () => screen.getByText("Final phase in 1:00.").closest("[data-tone]")!;

describe("Banner (kit)", () => {
  it.each(CASES)("%s, with an action: %s", async (tone, classes, withAction) => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderIntl(
      <Banner
        tone={tone}
        text="Final phase in 1:00."
        action={withAction ? { label: "Details", onClick } : undefined}
      />,
    );
    expect(banner()).toHaveAttribute("data-tone", tone);
    expect(banner()).toHaveClass(...classes, "w-full", "min-h-tap-min");
    // Never colour alone: the line is text, the icon only decorates it.
    expect(screen.getByText("Final phase in 1:00.")).toHaveClass("text-caption");
    expect(banner().querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    if (withAction) {
      const button = screen.getByRole("button", { name: "Details" });
      expect(button).toHaveClass("min-h-tap-min", "min-w-tap-min", "focus-ring");
      await user.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    } else {
      expect(screen.queryByRole("button")).toBeNull();
      expect(screen.queryByRole("link")).toBeNull();
    }
  });

  it("offline shows the Wi-Fi-off icon; the others theirs", () => {
    const { rerender, container } = renderIntl(<Banner tone="offline" text="Reconnecting…" />);
    const offlinePaths = container.querySelector("svg")!.innerHTML;
    rerender(<Banner tone="info" text="Reconnecting…" />);
    expect(container.querySelector("svg")!.innerHTML).not.toBe(offlinePaths);
  });

  it("an action with href is a link (a plain <a> by default, 48 px)", () => {
    renderIntl(
      <Banner
        tone="info"
        text="Final phase in 1:00."
        action={{ label: "How it works", href: "/how" }}
      />,
    );
    const link = screen.getByRole("link", { name: "How it works" });
    expect(link).toHaveAttribute("href", "/how");
    expect(link).toHaveClass("min-h-tap-min", "focus-ring");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("an action with href uses the app's Link when given", () => {
    function AppLink({ href, className, children }: KitLinkProps) {
      return (
        <a href={href} className={className} data-app-link>
          {children}
        </a>
      );
    }
    renderIntl(
      <Banner
        tone="warn"
        text="Final phase in 1:00."
        action={{ label: "Details", href: "/drop?code=AB12" }}
        Link={AppLink}
      />,
    );
    const link = screen.getByRole("link", { name: "Details" });
    expect(link).toHaveAttribute("data-app-link");
    expect(link).toHaveAttribute("href", "/drop?code=AB12");
  });

  it("children instead of text", () => {
    renderIntl(
      <Banner tone="error">
        <b>Payment failed.</b> You weren&apos;t charged.
      </Banner>,
    );
    expect(screen.getByText("Payment failed.").closest("p")).toHaveTextContent(
      "Payment failed. You weren't charged.",
    );
  });

  it("is not a live region itself (the screen's own status region announces it)", () => {
    renderIntl(<Banner tone="offline" text="Reconnecting…" />);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.querySelector("[aria-live]")).toBeNull();
  });

  it("in Amharic its line is at least 13 px (Caption, never Micro)", () => {
    renderIntl(<Banner tone="offline" text="እንደገና በመገናኘት ላይ…" />, "am");
    const line = screen.getByText("እንደገና በመገናኘት ላይ…");
    expect(line).toHaveClass("text-caption");
    expect(line).not.toHaveClass("text-micro");
  });
});
