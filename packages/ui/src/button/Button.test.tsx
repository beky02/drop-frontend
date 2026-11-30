import { useFormatEtb, useT } from "@drop/i18n";
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CheckIcon } from "../icons";
import { itRendersEachState } from "../test/states";
import { Button, TAP_LATCH_MS } from "./Button";

describe("Button", () => {
  it("calls onClick on a tap and is a real button", () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Pay ETB 10 & join</Button>);
    const button = screen.getByRole("button", { name: "Pay ETB 10 & join" });
    expect(button).toHaveAttribute("type", "button");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("secondary: the quiet look (surface fill, indigo text), still a plain action", () => {
    const onClick = vi.fn();
    render(
      <Button variant="secondary" size="md" onClick={onClick}>
        Joined
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Joined" });
    expect(button).toHaveClass("bg-stage", "text-indigo");
    expect(button).not.toHaveAttribute("aria-disabled");
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("plain: an indigo text button (a state's second action, the States board), muted when disabled (F42)", () => {
    const { rerender } = render(
      <Button variant="plain" size="md">
        Change amount
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Change amount" });
    expect(button).toHaveClass("bg-transparent", "text-indigo");
    expect(button).not.toHaveClass("text-link");
    rerender(
      <Button variant="plain" size="md" disabled>
        Change amount
      </Button>,
    );
    expect(button).toHaveClass("bg-transparent", "text-text-3");
  });

  it("busy: aria-busy, keeps focus, a second tap does nothing", () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Pay ETB 10 & join</Button>);
    const button = screen.getByRole("button");
    button.focus();
    fireEvent.click(button);
    rerender(
      <Button onClick={onClick} busy>
        Placing bid…
      </Button>,
    );
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled(); // a native `disabled` would drop focus to <body> mid-request
    expect(button).toHaveFocus();
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("two taps before the caller turns busy charge once", () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Pay ETB 10 & join</Button>);
    const button = screen.getByRole("button");
    fireEvent.click(button);
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
    // A caller that never turns busy (not a server action) gets taps back after the latch.
    act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("a fast answer inside a double tap doesn't make the second tap a new action", () => {
    vi.useFakeTimers();
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Pay</Button>);
    const button = screen.getByRole("button");
    fireEvent.click(button);
    rerender(
      <Button onClick={onClick} busy>
        Pay
      </Button>,
    );
    rerender(<Button onClick={onClick}>Pay</Button>); // the server answered in a few ms
    fireEvent.click(button); // the second half of the double tap
    expect(onClick).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
    fireEvent.click(button); // a deliberate tap later is a new action
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it("as a submit button it never submits its form while busy, disabled or latched", async () => {
    const onSubmit = vi.fn((event: SubmitEvent) => event.preventDefault());
    const onClick = vi.fn();
    function TopUp({ busy = false, disabled = false }: { busy?: boolean; disabled?: boolean }) {
      return (
        <form onSubmit={(e) => onSubmit(e.nativeEvent as SubmitEvent)}>
          <input aria-label="Amount" />
          <Button type="submit" onClick={onClick} busy={busy} disabled={disabled}>
            Top up ETB 100
          </Button>
        </form>
      );
    }
    const user = userEvent.setup();
    const { rerender } = render(<TopUp />);
    const button = screen.getByRole("button");
    await user.dblClick(button); // a double tap: one submit
    expect(onSubmit).toHaveBeenCalledTimes(1);

    rerender(<TopUp busy />);
    await user.click(button);
    await user.type(screen.getByLabelText("Amount"), "{Enter}"); // Enter submits through the default button
    expect(onSubmit).toHaveBeenCalledTimes(1);

    rerender(<TopUp disabled />);
    await user.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("busy with a busyLabel tells screen readers it is sending, price still shown", () => {
    render(
      <Button busy busyLabel="Placing bid…">
        Bid · ETB 2
      </Button>,
    );
    const button = screen.getByRole("button");
    expect(button).toHaveTextContent("Bid · ETB 2");
    expect(screen.getByText("Placing bid…")).toHaveClass("sr-only");
    expect(button).toHaveAccessibleName("Bid · ETB 2 Placing bid…");
  });

  it("disabled: no click, still focusable and named", () => {
    const onClick = vi.fn();
    render(
      <Button onClick={onClick} disabled>
        Daily limit reached
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Daily limit reached" });
    button.focus();
    expect(button).toHaveFocus();
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toHaveAttribute("aria-busy");
    fireEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("shows a spinner only while busy", () => {
    const { container, rerender } = render(<Button>Pay</Button>);
    expect(container.querySelector("svg")).toBeNull();
    rerender(<Button busy>Placing bid…</Button>);
    expect(container.querySelector("svg")).not.toBeNull();
  });
});

/** A chargeable action: the price is on the button (CLAUDE.md rule 7). */
function PayButton({ busy = false }: { busy?: boolean }) {
  const t = useT("join");
  const etb = useFormatEtb();
  return <Button busy={busy}>{t("payBtn", { fee: etb(1000) })}</Button>;
}

function DarkButton() {
  const t = useT("join");
  return <Button variant="dark">{t("toWaiting")}</Button>;
}

function SecondaryButton() {
  const t = useT("detail");
  return (
    <Button variant="secondary" size="md" icon={<CheckIcon />}>
      {t("joinedLabel")}
    </Button>
  );
}

function TextButton() {
  const t = useT("common");
  return (
    <Button variant="text" size="md">
      {t("notNow")}
    </Button>
  );
}

function DisabledButton() {
  const t = useT("live");
  return <Button disabled>{t("dailyBtn")}</Button>;
}

describe("Button's states (were stories, F38)", () => {
  itRendersEachState([
    { name: "Primary", render: () => <PayButton /> },
    {
      name: "Busy",
      render: () => <PayButton busy />,
      check: (page) => expect(page.querySelector('button[aria-busy="true"]')).not.toBeNull(),
    },
    { name: "Dark", render: () => <DarkButton /> },
    {
      name: "Secondary",
      render: () => <SecondaryButton />,
      check: (page) =>
        expect(page.querySelector("button.bg-stage:not([aria-disabled])")).not.toBeNull(),
    },
    { name: "Text", render: () => <TextButton /> },
    {
      name: "Disabled",
      render: () => <DisabledButton />,
      check: (page) =>
        expect(page.querySelector('button[aria-disabled="true"]:not([aria-busy])')).not.toBeNull(),
    },
  ]);
});
