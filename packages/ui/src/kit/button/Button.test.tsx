import { act, fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TAP_LATCH_MS } from "../../button/use-tap-latch";
import type { KitLinkProps } from "../link";
import { renderIntl } from "../../test/render";
import { Button, type ButtonVariant } from "./Button";

/** Each variant's resting fill, text and shape (05-design-system §4). */
const LOOKS: Record<ButtonVariant, string[]> = {
  primary: ["bg-mint", "text-indigo", "min-h-btn-h", "rounded-v2-btn", "text-body-l"],
  strong: ["bg-indigo", "text-white", "min-h-btn-h", "rounded-v2-btn", "text-body-l"],
  secondary: ["bg-white", "text-indigo", "inset-shadow-ring-focus", "min-h-btn-h-2", "text-body-s"],
  quiet: ["bg-white", "text-indigo", "inset-shadow-ring-1", "min-h-btn-h-2", "text-body-s"],
  "danger-text": ["bg-transparent", "text-red-text", "min-h-tap-min", "min-w-tap-min"],
  link: ["bg-transparent", "text-link", "min-h-tap-min", "min-w-tap-min"],
  // V3 (F77): the soft guest button and the green "You're in".
  soft: ["bg-mint-soft", "text-link", "inset-shadow-ring-soft", "min-h-btn-h", "text-body-l"],
  joined: ["bg-green-tint", "text-green-text", "min-h-btn-h", "text-body-l"],
};
const VARIANTS = Object.keys(LOOKS) as ButtonVariant[];
const TEXT_ONLY = new Set<ButtonVariant>(["danger-text", "link"]);

describe("Button", () => {
  describe.each(VARIANTS)("%s", (variant) => {
    it("default: its look, a real button, a tap calls onClick", () => {
      const onClick = vi.fn();
      renderIntl(
        <Button variant={variant} onClick={onClick}>
          Join · ETB 10
        </Button>,
      );
      const button = screen.getByRole("button", { name: "Join · ETB 10" });
      expect(button).toHaveAttribute("type", "button");
      expect(button).toHaveClass("focus-ring", ...LOOKS[variant]);
      expect(button).not.toHaveAttribute("aria-busy");
      expect(button).not.toHaveAttribute("aria-disabled");
      expect(button.querySelector("svg")).toBeNull();
      fireEvent.click(button);
      expect(onClick).toHaveBeenCalledTimes(1);
    });

    it("loading: spinner, aria-busy, label kept with the busy label, taps ignored", () => {
      const onClick = vi.fn();
      renderIntl(
        <Button variant={variant} onClick={onClick} loading busyLabel="Placing bid…">
          Bid · ETB 2
        </Button>,
      );
      const button = screen.getByRole("button");
      expect(button).toHaveAttribute("aria-busy", "true");
      expect(button).toHaveAttribute("aria-disabled", "true");
      expect(button).not.toBeDisabled(); // a native `disabled` would drop focus to <body> mid-request
      expect(button).toHaveTextContent("Bid · ETB 2");
      expect(button).toHaveAccessibleName("Bid · ETB 2 Placing bid…");
      expect(screen.getByText("Placing bid…")).toHaveClass("sr-only");
      expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      fireEvent.click(button);
      expect(onClick).not.toHaveBeenCalled();
    });

    it("disabled: the disabled colours, still focusable and named, taps ignored", () => {
      const onClick = vi.fn();
      renderIntl(
        <Button variant={variant} onClick={onClick} disabled>
          Daily limit reached
        </Button>,
      );
      const button = screen.getByRole("button", { name: "Daily limit reached" });
      expect(button).toHaveAttribute("aria-disabled", "true");
      expect(button).not.toHaveAttribute("aria-busy");
      expect(button).toHaveClass("text-disabled-text");
      if (TEXT_ONLY.has(variant)) expect(button).not.toHaveClass("bg-disabled-bg");
      else expect(button).toHaveClass("bg-disabled-bg");
      button.focus();
      expect(button).toHaveFocus();
      fireEvent.click(button);
      expect(onClick).not.toHaveBeenCalled();
    });
  });

  it("loading without a busyLabel: screen readers hear “Please wait…”", () => {
    renderIntl(<Button loading>Top up ETB 100</Button>);
    expect(screen.getByRole("button")).toHaveAccessibleName("Top up ETB 100 Please wait…");
  });

  it("the pressed colour only while it takes taps", () => {
    const { rerender } = renderIntl(<Button>Join</Button>);
    expect(screen.getByRole("button")).toHaveClass("active:bg-mint-pressed");
    rerender(<Button loading>Join</Button>);
    expect(screen.getByRole("button")).not.toHaveClass("active:bg-mint-pressed");
  });

  it("transitions name a token duration (0 ms under reduced motion)", () => {
    renderIntl(<Button>Join</Button>);
    expect(screen.getByRole("button")).toHaveClass("transition-colors", "duration-fast");
  });

  it("two fast taps before the caller turns loading act once (the tap latch)", () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    renderIntl(<Button onClick={onClick}>Join · ETB 10</Button>);
    const button = screen.getByRole("button");
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("as a submit button it never submits its form while loading or disabled", async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    function TopUp({ loading = false, disabled = false }) {
      return (
        <form onSubmit={(e) => onSubmit(e.nativeEvent as SubmitEvent)}>
          <Button type="submit" loading={loading} disabled={disabled}>
            Top up ETB 100
          </Button>
        </form>
      );
    }
    const user = userEvent.setup();
    const { rerender } = renderIntl(<TopUp />);
    const button = screen.getByRole("button");
    expect(button).toHaveAttribute("type", "submit");
    await user.dblClick(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    rerender(<TopUp loading />);
    await user.click(button);
    rerender(<TopUp disabled />);
    await user.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it("with href: a link drawn as the button, through the app's Link", () => {
    function AppLink({ children, ...rest }: KitLinkProps) {
      return (
        <a data-app-link {...rest}>
          {children}
        </a>
      );
    }
    renderIntl(
      <Button variant="strong" href="/drop/join/?id=d1" Link={AppLink}>
        Top up & join
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Top up & join" });
    expect(link).toHaveAttribute("href", "/drop/join/?id=d1");
    expect(link).toHaveAttribute("data-app-link");
    expect(link).toHaveClass("focus-ring", ...LOOKS.strong);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("compact: a card's 48 px button with the box radius (V3, F77)", () => {
    renderIntl(
      <Button variant="soft" compact href="/drop">
        Join · ETB 10
      </Button>,
    );
    const link = screen.getByRole("link", { name: "Join · ETB 10" });
    expect(link).toHaveClass("min-h-btn-h-2", "rounded-box", "bg-mint-soft");
    expect(link).not.toHaveClass("min-h-btn-h");
  });

  it("speaks Amharic", () => {
    renderIntl(<Button loading>ይቀላቀሉ · ETB 10</Button>, "am");
    expect(screen.getByRole("button")).toHaveAccessibleName("ይቀላቀሉ · ETB 10 እባክዎ ይጠብቁ…");
  });
});
