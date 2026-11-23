import { act, fireEvent, screen } from "@testing-library/react";
import { Activity } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TAP_LATCH_MS } from "../button/use-tap-latch";
import { renderIntl } from "../test/render";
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

  it("a free bid says so, never 'ETB 0', and is tapped like a paid one (F06b B14)", () => {
    const onBid = vi.fn();
    const { rerender } = renderIntl(<BidButton state="ready" feeSantim={200} free onBid={onBid} />);
    expect(button().textContent).toBe("Bid · free bid");
    expect(button()).toHaveClass("bg-mint");
    rerender(<BidButton state="back" feeSantim={1000} free onBid={onBid} />);
    expect(button().textContent).toBe("Bid back · free bid");
    expect(button().textContent).not.toContain("ETB");
    fireEvent.click(button());
    expect(onBid).toHaveBeenCalledTimes(1);
    rerender(<BidButton state="back" feeSantim={1000} free={false} onBid={onBid} />);
    expect(button().textContent).toBe("Bid back · ETB 10");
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
