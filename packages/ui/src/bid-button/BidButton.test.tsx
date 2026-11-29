import { act, fireEvent, screen } from "@testing-library/react";
import { Activity, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAP_LATCH_MS } from "../button/use-tap-latch";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { BidButton, type BidButtonProps } from "./BidButton";

const button = () => screen.getByRole("button");
const noop = () => {};

describe("BidButton", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("every chargeable state shows its amount from santim: Bid · ETB 2, Bid back · ETB 10, Top up ETB 100 to bid", () => {
    const { rerender } = renderIntl(<BidButton state="ready" feeSantim={200} onBid={noop} />);
    expect(button().textContent).toBe("Bid · ETB 2");
    rerender(<BidButton state="back" feeSantim={1000} onBid={noop} />);
    expect(button().textContent).toBe("Bid back · ETB 10");
    rerender(<BidButton state="ready" feeSantim={1550} onBid={noop} />);
    expect(button().textContent).toBe("Bid · ETB 15.50");
    rerender(<BidButton state="topup" amountSantim={10000} onTopup={noop} />);
    expect(button().textContent).toBe("Top up ETB 100 to bid");
    expect(button()).toHaveClass("bg-indigo", "text-white");
    expect(button()).not.toHaveAttribute("aria-disabled");
  });

  it("in Amharic too", () => {
    renderIntl(<BidButton state="back" feeSantim={1000} onBid={noop} />, "am");
    expect(button().textContent).toBe("መልሰው ይጫረቱ · ETB 10");
  });

  it("practice says practice and no ETB: nothing is charged", () => {
    const onBid = vi.fn();
    renderIntl(<BidButton state="practice" onBid={onBid} />);
    expect(button().textContent).toBe("Bid · practice");
    expect(button().textContent).not.toContain("ETB");
    fireEvent.click(button());
    expect(onBid).toHaveBeenCalledTimes(1);
  });

  it("sending: aria-busy, locked, keeps focus, says Placing bid…", () => {
    const onBid = vi.fn();
    const { rerender } = renderIntl(<BidButton state="ready" feeSantim={200} onBid={onBid} />);
    button().focus();
    fireEvent.click(button());
    rerender(<BidButton state="sending" />);
    expect(button()).toHaveAttribute("aria-busy", "true");
    expect(button()).toHaveAttribute("aria-disabled", "true");
    expect(button()).not.toBeDisabled(); // a native `disabled` would drop focus mid-request
    expect(button()).toHaveFocus();
    expect(button()).toHaveClass("bg-mint-busy");
    expect(button().textContent).toBe("Placing bid…");
    act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
    fireEvent.click(button());
    expect(onBid).toHaveBeenCalledTimes(1);
  });

  it("two taps before the state changes call onBid once", () => {
    const onBid = vi.fn();
    renderIntl(<BidButton state="ready" feeSantim={200} onBid={onBid} />);
    fireEvent.click(button());
    fireEvent.click(button());
    expect(onBid).toHaveBeenCalledTimes(1);
  });

  it("after the answer, a tap is a new action — but not the second half of a double tap", () => {
    const onBid = vi.fn();
    const { rerender } = renderIntl(<BidButton state="ready" feeSantim={200} onBid={onBid} />);
    fireEvent.click(button());
    rerender(<BidButton state="sending" />);
    rerender(<BidButton state="leading" />);
    rerender(<BidButton state="back" feeSantim={300} onBid={onBid} />); // outbid, all within the double tap
    fireEvent.click(button());
    expect(onBid).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
    fireEvent.click(button()); // a deliberate "Bid back"
    expect(onBid).toHaveBeenCalledTimes(2);
  });

  const locked: [BidButtonProps, string, string][] = [
    [{ state: "leading" }, "You're leading", "border-leading"],
    [{ state: "topup", paused: true }, "Top up to bid", "bg-line"],
    [{ state: "allused", maxBids: 10 }, "All 10 bids used", "bg-line"],
    [{ state: "daily" }, "Daily limit reached", "bg-line"],
    [{ state: "off" }, "Reconnecting…", "bg-line"],
    [{ state: "ended" }, "Drop ended", "bg-line"],
    [{ state: "paused" }, "Bidding is paused", "bg-line"],
    [{ state: "monthly" }, "Monthly limit reached", "bg-line"],
  ];
  for (const [props, label, look] of locked) {
    it(`${props.state}${"paused" in props ? " (paused)" : ""}: "${label}", locked, focusable, no ETB`, () => {
      const onBid = vi.fn();
      const { rerender } = renderIntl(<BidButton state="ready" feeSantim={200} onBid={onBid} />);
      rerender(<BidButton {...props} />);
      act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
      button().focus();
      fireEvent.click(button()); // no handler to reach: the lock is aria-disabled + the latch (tested above)
      expect(button().textContent).toBe(label);
      expect(button()).toHaveAttribute("aria-disabled", "true");
      expect(button()).not.toHaveAttribute("aria-busy");
      expect(button()).toHaveFocus();
      expect(button()).toHaveClass(look);
      expect(button().textContent).not.toContain("ETB");
    });
  }

  it("syncing (no user state yet, F06a Q2): aria-busy, locked, keeps focus, says Checking your bids…, no ETB", () => {
    const onBid = vi.fn();
    const { rerender } = renderIntl(<BidButton state="ready" feeSantim={200} onBid={onBid} />);
    rerender(<BidButton state="syncing" />);
    act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
    button().focus();
    fireEvent.click(button());
    expect(onBid).not.toHaveBeenCalled();
    expect(button().textContent).toBe("Checking your bids…");
    expect(button()).toHaveAttribute("aria-busy", "true");
    expect(button()).toHaveAttribute("aria-disabled", "true");
    expect(button()).toHaveFocus();
    expect(button()).toHaveClass("bg-line");
  });

  it("all used counts the drop's own ladder, not a literal 10 — and one bid is singular", () => {
    const { rerender } = renderIntl(<BidButton state="allused" maxBids={6} />);
    expect(button().textContent).toBe("All 6 bids used");
    rerender(<BidButton state="allused" maxBids={1} />);
    expect(button().textContent).toBe("Your 1 bid is used");
  });

  it("a latch cut short by hiding (React Activity) doesn't leave the button dead when it shows again", () => {
    const onBid = vi.fn();
    const view = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <BidButton state="ready" feeSantim={200} onBid={onBid} />
      </Activity>
    );
    const { rerender } = renderIntl(view("visible"));
    fireEvent.click(button());
    rerender(view("hidden")); // effects clean up inside the latch window; refs survive
    rerender(view("visible"));
    act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
    fireEvent.click(button());
    expect(onBid).toHaveBeenCalledTimes(2);
  });

  it("the top-up tap calls onTopup once; paused (final phase) never", () => {
    const onTopup = vi.fn();
    const { rerender } = renderIntl(
      <BidButton state="topup" amountSantim={10000} onTopup={onTopup} />,
    );
    fireEvent.click(button());
    fireEvent.click(button());
    expect(onTopup).toHaveBeenCalledTimes(1);
    rerender(<BidButton state="topup" paused />);
    act(() => vi.advanceTimersByTime(TAP_LATCH_MS));
    fireEvent.click(button());
    expect(onTopup).toHaveBeenCalledTimes(1);
  });

  it("refuses an amount that isn't whole santim", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderIntl(<BidButton state="ready" feeSantim={2.5} onBid={noop} />)).toThrow(
      RangeError,
    );
  });
});

/** The pinned bottom bar's white (design-spec §5), where the button sits. */
function Bar({ children }: { children: ReactNode }) {
  return <div className="rounded-sheet bg-white p-4 shadow-v1-sheet">{children}</div>;
}

/** The bid button: tappable, busy (sending) or locked; and its label, when given. */
function bidButton(page: HTMLElement, kind: "tap" | "busy" | "locked", label?: RegExp) {
  const button = page.querySelector("button")!;
  expect(button.getAttribute("aria-busy")).toBe(kind === "busy" ? "true" : null);
  expect(button.getAttribute("aria-disabled")).toBe(kind === "tap" ? null : "true");
  if (label) expect(button.textContent).toMatch(label);
}

describe("BidButton's states (were stories, F38)", () => {
  itRendersEachState([
    {
      // C1: the first bid, ETB 2 (200 santim).
      name: "Ready",
      render: () => (
        <Bar>
          <BidButton state="ready" feeSantim={200} onBid={noop} />
        </Bar>
      ),
      check: (page) => bidButton(page, "tap", / · ETB 2$/),
    },
    {
      // C5: outbid, the next bid ETB 10.
      name: "Back",
      render: () => (
        <Bar>
          <BidButton state="back" feeSantim={1000} onBid={noop} />
        </Bar>
      ),
      check: (page) => bidButton(page, "tap", / · ETB 10$/),
    },
    {
      // C2: locked until the server answers.
      name: "Sending",
      render: () => (
        <Bar>
          <BidButton state="sending" />
        </Bar>
      ),
      check: (page) => bidButton(page, "busy"),
    },
    {
      // C3/C4: the server says you lead.
      name: "Leading",
      render: () => (
        <Bar>
          <BidButton state="leading" />
        </Bar>
      ),
      check: (page) => bidButton(page, "locked"),
    },
    {
      // C9a: the balance is short; ETB 100 picked.
      name: "Topup",
      render: () => (
        <Bar>
          <BidButton state="topup" amountSantim={10000} onTopup={noop} />
        </Bar>
      ),
      check: (page) => bidButton(page, "tap", /ETB 100/),
    },
    {
      // C9a in the final phase: no top-ups (design-spec §8.6).
      name: "TopupPaused",
      render: () => (
        <Bar>
          <BidButton state="topup" paused />
        </Bar>
      ),
      check: (page) => bidButton(page, "locked"),
    },
    {
      // C9b: the drop's ladder of 10 is used.
      name: "AllUsed",
      render: () => (
        <Bar>
          <BidButton state="allused" maxBids={10} />
        </Bar>
      ),
      check: (page) => bidButton(page, "locked", /10/),
    },
    {
      // C9c: the daily limit is reached.
      name: "Daily",
      render: () => (
        <Bar>
          <BidButton state="daily" />
        </Bar>
      ),
      check: (page) => bidButton(page, "locked"),
    },
    {
      // C9c for the monthly limit (F06a Q1).
      name: "Monthly",
      render: () => (
        <Bar>
          <BidButton state="monthly" />
        </Bar>
      ),
      check: (page) => bidButton(page, "locked"),
    },
    {
      // C10: reconnecting.
      name: "Off",
      render: () => (
        <Bar>
          <BidButton state="off" />
        </Bar>
      ),
      check: (page) => bidButton(page, "locked"),
    },
    {
      // F06a Q2: a snapshot, but the user's own state hasn't come yet.
      name: "Syncing",
      render: () => (
        <Bar>
          <BidButton state="syncing" />
        </Bar>
      ),
      check: (page) => bidButton(page, "busy", /^Checking|በማረጋገጥ/),
    },
    {
      // F06a Q2: DROP paused the drop.
      name: "Paused",
      render: () => (
        <Bar>
          <BidButton state="paused" />
        </Bar>
      ),
      check: (page) => bidButton(page, "locked"),
    },
    {
      // C8: the clock hit zero.
      name: "Ended",
      render: () => (
        <Bar>
          <BidButton state="ended" />
        </Bar>
      ),
      check: (page) => bidButton(page, "locked"),
    },
    {
      // A5b: the practice drop — nothing is charged.
      name: "Practice",
      render: () => (
        <Bar>
          <BidButton state="practice" onBid={noop} />
        </Bar>
      ),
      check: (page) => {
        bidButton(page, "tap");
        expect(page.querySelector("button")?.textContent).not.toContain("ETB");
      },
    },
  ]);
});
