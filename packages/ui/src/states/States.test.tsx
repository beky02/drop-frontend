import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderIntl } from "../test/render";
import { States } from "./States";

const MINUTE = 60_000;
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 10, 21, 10, 0, 0); // the fake phone clock
const iso = (ms: number) => new Date(ms).toISOString();
const digits = (text: string | null | undefined) => (text ?? "").replace(/\D/g, "");

describe("States", () => {
  describe("G1 loading", () => {
    it("card skeletons, busy and decorative; the shimmer only where motion is allowed", () => {
      const { container } = renderIntl(<States state="loading" count={3} />);
      expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
      const cards = container.querySelectorAll("[data-skeleton]");
      expect(cards).toHaveLength(3);
      for (const card of cards) expect(card).toHaveAttribute("aria-hidden", "true");
      expect(container.querySelectorAll(".motion-safe\\:animate-pulse").length).toBeGreaterThan(0);
      expect(container.querySelector(".animate-pulse")).toBeNull(); // never without motion-safe:
    });

    it("the slow-network note appears in a status region that was there before it", () => {
      const { rerender } = renderIntl(<States state="loading" />);
      const status = screen.getByRole("status");
      expect(status).toBeEmptyDOMElement();
      rerender(<States state="loading" slow />);
      expect(screen.getByRole("status")).toBe(status);
      expect(status).toHaveTextContent("Slow network? Drops will appear in a moment.");
    });
  });

  describe("G2 empty", () => {
    it("Turn on drop alerts and Try a practice drop call back", () => {
      const onAlerts = vi.fn();
      const onPractice = vi.fn();
      renderIntl(<States state="empty" onAlerts={onAlerts} onPractice={onPractice} />);
      expect(screen.getByRole("heading", { name: "No drops right now" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Turn on drop alerts" }));
      fireEvent.click(screen.getByRole("button", { name: "Try a practice drop" }));
      expect(onAlerts).toHaveBeenCalledTimes(1);
      expect(onPractice).toHaveBeenCalledTimes(1);
    });

    it("while alerts are saving both buttons lock; without onAlerts there is no alerts button", () => {
      const onPractice = vi.fn();
      const { rerender } = renderIntl(
        <States state="empty" onAlerts={() => {}} alertsBusy onPractice={onPractice} />,
      );
      expect(screen.getByRole("button", { name: "Turn on drop alerts" })).toHaveAttribute(
        "aria-busy",
        "true",
      );
      fireEvent.click(screen.getByRole("button", { name: "Try a practice drop" }));
      expect(onPractice).not.toHaveBeenCalled();
      rerender(<States state="empty" onPractice={onPractice} />);
      expect(screen.queryByRole("button", { name: "Turn on drop alerts" })).toBeNull();
    });
  });

  describe("G3 offline", () => {
    it("Try again calls back and locks while busy; it never says you weren't charged", () => {
      const onRetry = vi.fn();
      const { unmount } = renderIntl(<States state="offline" onRetry={onRetry} />);
      expect(screen.getByRole("heading", { name: "You're offline" })).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Try again" }));
      expect(onRetry).toHaveBeenCalledTimes(1);
      unmount();
      renderIntl(<States state="offline" onRetry={onRetry} retryBusy />);
      expect(screen.getByRole("button", { name: "Try again" })).toHaveAttribute(
        "aria-busy",
        "true",
      );
      expect(document.body).not.toHaveTextContent(/weren.t charged/i);
    });
  });

  describe("G4 payment failed", () => {
    it("shows the top-up amount in its row and on the retry button, from santim", () => {
      const onRetry = vi.fn();
      const onChangeAmount = vi.fn();
      renderIntl(
        <States
          state="paymentFailed"
          open
          onClose={() => {}}
          amountSantim={10000}
          onRetry={onRetry}
          onChangeAmount={onChangeAmount}
        />,
      );
      const sheet = screen.getByRole("dialog", { name: "Payment didn't go through" });
      expect(within(sheet).getByText("Top-up").parentElement).toHaveTextContent("Top-upETB 100");
      fireEvent.click(within(sheet).getByRole("button", { name: "Try again · ETB 100" }));
      fireEvent.click(within(sheet).getByRole("button", { name: "Change amount" }));
      expect(onRetry).toHaveBeenCalledTimes(1);
      expect(onChangeAmount).toHaveBeenCalledTimes(1);
    });

    it("can't be closed while the retry waits for telebirr", () => {
      const onClose = vi.fn();
      const props = {
        state: "paymentFailed",
        open: true,
        onClose,
        amountSantim: 5050,
        onRetry: () => {},
        onChangeAmount: () => {},
      } as const;
      const { rerender } = renderIntl(<States {...props} retryBusy />);
      const dialog = screen.getByRole("dialog");
      expect(within(dialog).getByRole("button", { name: "Try again · ETB 50.50" })).toHaveAttribute(
        "aria-busy",
        "true",
      );
      fireEvent(dialog, new Event("cancel", { cancelable: true }));
      expect(onClose).not.toHaveBeenCalled();
      rerender(<States {...props} />);
      fireEvent(screen.getByRole("dialog"), new Event("cancel", { cancelable: true }));
      expect(onClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("G5 joining closed", () => {
    it("its title and body; Watch live and See upcoming drops call back", () => {
      const onWatch = vi.fn();
      const onUpcoming = vi.fn();
      renderIntl(<States state="joinClosed" onWatch={onWatch} onUpcoming={onUpcoming} />);
      expect(screen.getByRole("heading", { name: "Joining has closed" })).toBeInTheDocument();
      expect(screen.getByText(/This drop has already started/)).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Watch live" }));
      fireEvent.click(screen.getByRole("button", { name: "See upcoming drops" }));
      expect(onWatch).toHaveBeenCalledTimes(1);
      expect(onUpcoming).toHaveBeenCalledTimes(1);
    });
  });

  describe("G6 on a break", () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: NOW });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const timer = () => screen.getByRole("timer", { name: "Your break ends in" });

    it("counts down to breakUntil in server time, on the shared ticker", () => {
      // The server is 30 s ahead of this phone: 90 s on the phone's clock is 60 s on the server's.
      renderIntl(<States state="onBreak" breakUntil={iso(NOW + 90_000)} serverOffsetMs={30_000} />);
      expect(timer()).toHaveAttribute("aria-live", "off");
      expect(timer()).toHaveTextContent("1:00");
      act(() => vi.advanceTimersByTime(1_000));
      expect(timer()).toHaveTextContent("0:59");
      act(() => vi.advanceTimersByTime(59_000));
      expect(timer()).toHaveTextContent("0:00");
      act(() => vi.advanceTimersByTime(5_000));
      expect(timer()).toHaveTextContent("0:00"); // never below zero
    });

    it("shows days for a long break, in English and Amharic", () => {
      const until = iso(NOW + 7 * DAY - 1_000);
      const { unmount } = renderIntl(
        <States state="onBreak" breakUntil={until} serverOffsetMs={0} />,
      );
      expect(timer()).toHaveTextContent("6 days · 23:59:59");
      unmount();
      renderIntl(<States state="onBreak" breakUntil={until} serverOffsetMs={0} />, "am");
      expect(screen.getByRole("timer")).toHaveTextContent("6 ቀን · 23:59:59");
      expect(screen.getByRole("heading", { name: "በእረፍት ላይ ነዎት" })).toBeInTheDocument();
    });

    it("one day left reads 1 day; the body names no duration", () => {
      renderIntl(
        <States state="onBreak" breakUntil={iso(NOW + DAY + 5 * MINUTE)} serverOffsetMs={0} />,
      );
      expect(timer()).toHaveTextContent("1 day · 0:05:00");
      expect(screen.getByText("You can't join or bid until your break ends.")).toBeInTheDocument();
    });

    it("two countdowns share one interval (the shared ticker), and it stops when they go", () => {
      const a = renderIntl(
        <States state="onBreak" breakUntil={iso(NOW + DAY)} serverOffsetMs={0} />,
      );
      const b = renderIntl(
        <States state="onBreak" breakUntil={iso(NOW + 2 * DAY)} serverOffsetMs={0} />,
      );
      expect(vi.getTimerCount()).toBe(1);
      a.unmount();
      b.unmount();
      expect(vi.getTimerCount()).toBe(0);
    });

    it("See my limits only when asked for", () => {
      const onLimits = vi.fn();
      const until = iso(NOW + DAY);
      const { rerender } = renderIntl(
        <States state="onBreak" breakUntil={until} serverOffsetMs={0} />,
      );
      expect(screen.queryByRole("button")).toBeNull();
      rerender(
        <States state="onBreak" breakUntil={until} serverOffsetMs={0} onLimits={onLimits} />,
      );
      fireEvent.click(screen.getByRole("button", { name: "See my limits" }));
      expect(onLimits).toHaveBeenCalledTimes(1);
    });
  });

  describe("G7 couldn't reach you", () => {
    it("shows the phone string it is given and no other number (rule 9)", () => {
      const { container } = renderIntl(
        <States
          state="unreachable"
          phoneMasked="+251 9•• ••• •42"
          onCallAgain={() => {}}
          onChangePhone={() => {}}
        />,
      );
      expect(screen.getByText(/We tried calling/)).toHaveTextContent(
        "We tried calling +251 9•• ••• •42 twice. Check the number or ask us to call again.",
      );
      // Every digit on screen is the given string's: nothing adds or reveals a number.
      expect(digits(container.textContent)).toBe("251942");
    });

    it("keeps the number on one line (no-break spaces), in Amharic too", () => {
      renderIntl(
        <States
          state="unreachable"
          phoneMasked="+251 9•• ••• •07"
          onCallAgain={() => {}}
          onChangePhone={() => {}}
        />,
        "am",
      );
      const body = screen.getByText(/ሁለት ጊዜ ደውለናል/);
      expect(body.textContent).toContain("+251 9•• ••• •07");
      expect(digits(body.textContent)).toBe("251907");
    });

    it("Call me again locks while busy, with Change phone number; both call back", () => {
      const onCallAgain = vi.fn();
      const onChangePhone = vi.fn();
      const props = {
        state: "unreachable",
        phoneMasked: "+251 9•• ••• •42",
        onCallAgain,
        onChangePhone,
      } as const;
      const { unmount } = renderIntl(<States {...props} />);
      fireEvent.click(screen.getByRole("button", { name: "Call me again" }));
      fireEvent.click(screen.getByRole("button", { name: "Change phone number" }));
      expect(onCallAgain).toHaveBeenCalledTimes(1);
      expect(onChangePhone).toHaveBeenCalledTimes(1);
      unmount();
      renderIntl(<States {...props} callBusy />);
      expect(screen.getByRole("button", { name: "Call me again" })).toHaveAttribute(
        "aria-busy",
        "true",
      );
      fireEvent.click(screen.getByRole("button", { name: "Change phone number" }));
      expect(onChangePhone).toHaveBeenCalledTimes(1);
    });
  });
});
