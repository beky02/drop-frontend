import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { I18nProvider, useT } from "@drop/i18n";
import { ALL_NAMESPACES } from "@drop/i18n/testing";
import { useState } from "react";
import { renderToString } from "react-dom/server";
import { NO_TIME } from "../hooks/use-now";
import { renderIntl } from "../test/render";
import { itRendersEachState } from "../test/states";
import { States } from "./States";

/** `states.closedBody`'s row in docs/v2/money-copy.md (the States board's line, approved): its en and am. */
function closedRow(): { en: string; am: string } {
  // The package's own folder is the test's working directory (vitest, turbo).
  const doc = readFileSync(resolve(process.cwd(), "../../docs/v2/money-copy.md"), "utf8");
  const row = doc
    .split("\n")
    .find((line) => line.startsWith("| `states.closedBody` (States board) |"));
  if (!row) throw new Error("docs/v2/money-copy.md has no `states.closedBody` (States board) row");
  const [, en, am] = row
    .split("|")
    .slice(1)
    .map((cell) => cell.trim());
  return { en: en!, am: am! };
}

const MINUTE = 60_000;
const DAY = 86_400_000;
const NOW = Date.UTC(2026, 10, 21, 10, 0, 0); // the fake phone clock
const iso = (ms: number) => new Date(ms).toISOString();
const digits = (text: string | null | undefined) => (text ?? "").replace(/\D/g, "");

describe("States", () => {
  describe("G1 loading", () => {
    it("card skeletons, busy and decorative; the shimmer only where motion is allowed", () => {
      const { container } = renderIntl(<States state="loading" count={3} />);
      const busy = container.querySelector('[aria-busy="true"]');
      expect(busy?.querySelectorAll("[data-skeleton]")).toHaveLength(3);
      // A live region inside a busy subtree may never be read: the note's region is its sibling.
      expect(busy?.querySelector('[role="status"]')).toBeNull();
      expect(container.querySelector('[role="status"]')).not.toBeNull();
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
      expect(screen.getByRole("button", { name: /^Turn on drop alerts/ })).toHaveAttribute(
        "aria-busy",
        "true",
      );
      expect(screen.getByRole("button", { name: /Turn on drop alerts/ })).toHaveTextContent(
        "Please wait…",
      );
      fireEvent.click(screen.getByRole("button", { name: "Try a practice drop" }));
      expect(onPractice).not.toHaveBeenCalled();
      rerender(<States state="empty" onPractice={onPractice} />);
      expect(screen.queryByRole("button", { name: "Turn on drop alerts" })).toBeNull();
    });

    it("without the alerts button the body doesn't ask to turn alerts on (review D2), in Amharic too", () => {
      const { unmount } = renderIntl(<States state="empty" onPractice={() => {}} />);
      expect(screen.getByText("New drops are added every day.")).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent(/Turn on alerts/i);
      unmount();
      renderIntl(<States state="empty" onPractice={() => {}} />, "am");
      expect(screen.getByText("በየቀኑ አዳዲስ ጨረታዎች ይጨመራሉ።")).toBeInTheDocument();
      expect(document.body).not.toHaveTextContent("ማሳወቂያ ያብሩ");
    });

    it("its status line sits where the alerts button was, always in the accessibility tree (review A1, D3)", () => {
      const { rerender } = renderIntl(
        <States state="empty" onAlerts={() => {}} onPractice={() => {}} />,
      );
      const region = screen.getByRole("status");
      expect(region).toBeEmptyDOMElement();
      expect(region.className).not.toMatch(/hidden/);
      rerender(<States state="empty" note="Drop alerts are on." onPractice={() => {}} />);
      expect(screen.getByRole("status")).toBe(region); // the same node: it was there before the text
      expect(region).toHaveTextContent("Drop alerts are on.");
      // Before the practice link, in the button's slot.
      const practice = screen.getByRole("button", { name: "Try a practice drop" });
      expect(
        region.compareDocumentPosition(practice) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    });

    it("when the focused alerts button goes away, focus moves to the status line, not the page (review A2)", () => {
      const { rerender } = renderIntl(
        <States state="empty" onAlerts={() => {}} onPractice={() => {}} />,
      );
      screen.getByRole("button", { name: "Turn on drop alerts" }).focus();
      rerender(<States state="empty" note="Drop alerts are on." onPractice={() => {}} />);
      expect(document.activeElement).toBe(screen.getByRole("status"));
    });

    it("a note never steals focus the user put elsewhere", () => {
      const { rerender } = renderIntl(
        <States state="empty" onAlerts={() => {}} onPractice={() => {}} />,
      );
      const practice = screen.getByRole("button", { name: "Try a practice drop" });
      practice.focus();
      rerender(<States state="empty" note="Drop alerts are on." onPractice={() => {}} />);
      expect(document.activeElement).toBe(practice);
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
      const busy = screen.getByRole("button", { name: "Try again Please wait…" });
      expect(busy).toHaveAttribute("aria-busy", "true");
      expect(screen.getByText("Please wait…")).toHaveClass("sr-only");
      expect(document.body).not.toHaveTextContent(/weren.t charged/i);
    });
  });

  describe("G3 retrying a charge", () => {
    it("a retry that re-sends a charge carries its price: Try again · ETB 10", () => {
      const onRetry = vi.fn();
      renderIntl(<States state="offline" onRetry={onRetry} retryAmountSantim={1000} />);
      fireEvent.click(screen.getByRole("button", { name: "Try again · ETB 10" }));
      expect(onRetry).toHaveBeenCalledTimes(1);
    });

    it("in Amharic too", () => {
      renderIntl(<States state="offline" onRetry={() => {}} retryAmountSantim={1000} />, "am");
      expect(screen.getByRole("button", { name: "እንደገና ይሞክሩ · ETB 10" })).toBeInTheDocument();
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

    it("the board's Balance row (F39): the server's balance once known, unchanged by the failed top-up", () => {
      const sheet = (balanceSantim?: number | null) => {
        const view = renderIntl(
          <States
            state="paymentFailed"
            open
            onClose={() => {}}
            amountSantim={10000}
            balanceSantim={balanceSantim}
            onChangeAmount={() => {}}
          />,
        );
        const dialog = screen.getByRole("dialog", { name: "Payment didn't go through" });
        const rows = within(dialog).queryByText("Balance")?.parentElement?.textContent ?? null;
        view.unmount();
        return rows;
      };
      expect(sheet(7500)).toBe("BalanceETB 75");
      expect(sheet(null)).toBeNull();
      expect(sheet()).toBeNull();
    });

    it("without onRetry (the live room's final phase, F06c review M1): no priced button, Change amount stays", () => {
      const onChangeAmount = vi.fn();
      renderIntl(
        <States
          state="paymentFailed"
          open
          onClose={() => {}}
          amountSantim={10000}
          onChangeAmount={onChangeAmount}
        />,
      );
      const sheet = screen.getByRole("dialog", { name: "Payment didn't go through" });
      expect(within(sheet).queryByRole("button", { name: /Try again/ })).toBeNull();
      fireEvent.click(within(sheet).getByRole("button", { name: "Change amount" }));
      expect(onChangeAmount).toHaveBeenCalledTimes(1);
    });

    it("in Amharic the retry button names its amount exactly", () => {
      renderIntl(
        <States
          state="paymentFailed"
          open
          onClose={() => {}}
          amountSantim={10000}
          onRetry={() => {}}
          onChangeAmount={() => {}}
        />,
        "am",
      );
      expect(screen.getByRole("button", { name: "እንደገና ይሞክሩ · ETB 100" })).toBeInTheDocument();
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
      const retry = within(dialog).getByRole("button", {
        name: "Try again · ETB 50.50 Please wait…",
      });
      expect(retry).toHaveAttribute("aria-busy", "true");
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
      renderIntl(
        <States state="joinClosed" nothingCharged onWatch={onWatch} onUpcoming={onUpcoming} />,
      );
      expect(screen.getByRole("heading", { name: "Joining has closed" })).toBeInTheDocument();
      expect(screen.getByText(closedRow().en)).toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "Watch live" }));
      fireEvent.click(screen.getByRole("button", { name: "See upcoming drops" }));
      expect(onWatch).toHaveBeenCalledTimes(1);
      expect(onUpcoming).toHaveBeenCalledTimes(1);
    });
  });

  it("G5's body is money-copy.md's approved line, en and am, as written there (F42; never \"you can watch\")", () => {
    const { en, am } = closedRow();
    expect(en).toBe("This drop ended before you joined, so nothing was charged.");
    const view = renderIntl(
      <States state="joinClosed" nothingCharged onWatch={() => {}} onUpcoming={() => {}} />,
    );
    expect(screen.getByText(en)).toBeInTheDocument();
    view.unmount();
    renderIntl(
      <States state="joinClosed" nothingCharged onWatch={() => {}} onUpcoming={() => {}} />,
      "am",
    );
    expect(screen.getByText(am)).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/መመልከት ይችላሉ/);
  });

  it("G5 without the caller's word on the charge says nothing about it: no body (F42, money review M1)", () => {
    renderIntl(<States state="joinClosed" onWatch={() => {}} onUpcoming={() => {}} />);
    expect(screen.getByRole("heading", { name: "Joining has closed" })).toBeInTheDocument();
    expect(screen.queryByText(closedRow().en)).toBeNull();
    expect(document.body.textContent).not.toMatch(/charged/);
  });

  describe("G6 on a break", () => {
    beforeEach(() => {
      vi.useFakeTimers({ now: NOW });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const timer = () => screen.getByRole("timer", { name: "Time left in your break" });
    const shows = (text: string) => expect(timer().textContent).toBe(text);

    it("counts down to breakUntil in server time, on the shared ticker", () => {
      // The server is 30 s ahead of this phone: 90 s on the phone's clock is 60 s on the server's.
      renderIntl(<States state="onBreak" breakUntil={iso(NOW + 90_000)} serverOffsetMs={30_000} />);
      expect(timer()).toHaveAttribute("aria-live", "off");
      shows("1:00");
      act(() => vi.advanceTimersByTime(1_000));
      shows("0:59");
      act(() => vi.advanceTimersByTime(59_000));
      shows("0:00");
      act(() => vi.advanceTimersByTime(5_000));
      shows("0:00"); // never below zero
    });

    it("in the exported HTML it shows a placeholder, never a countdown from 0", () => {
      const html = renderToString(
        <I18nProvider messages={ALL_NAMESPACES} locale="en">
          <States state="onBreak" breakUntil={iso(NOW + 90_000)} serverOffsetMs={0} />
        </I18nProvider>,
      );
      expect(html).toContain(NO_TIME);
      expect(html).not.toMatch(/\d+:\d\d/);
    });

    it("shows days for a long break, in English and Amharic", () => {
      const until = iso(NOW + 7 * DAY - 1_000);
      const { unmount } = renderIntl(
        <States state="onBreak" breakUntil={until} serverOffsetMs={0} />,
      );
      shows("6 days · 23:59:59");
      unmount();
      renderIntl(<States state="onBreak" breakUntil={until} serverOffsetMs={0} />, "am");
      expect(screen.getByRole("timer").textContent).toBe("6 ቀን · 23:59:59");
      expect(screen.getByRole("heading", { name: "በእረፍት ላይ ነዎት" })).toBeInTheDocument();
    });

    it("one day left reads 1 day; the body names no duration", () => {
      renderIntl(
        <States state="onBreak" breakUntil={iso(NOW + DAY + 5 * MINUTE)} serverOffsetMs={0} />,
      );
      shows("1 day · 0:05:00");
      expect(screen.getByText("You can't join or bid until your break ends.")).toBeInTheDocument();
    });

    it("under a day, hours and minutes only", () => {
      renderIntl(
        <States
          state="onBreak"
          breakUntil={iso(NOW + 5 * 3_600_000 + 14 * MINUTE)}
          serverOffsetMs={0}
        />,
      );
      shows("5:14:00");
    });

    it("focusTitle: the title takes focus when G6 replaces what the user was on (F06b A1); otherwise it doesn't", () => {
      const { unmount } = renderIntl(
        <States state="onBreak" breakUntil={iso(NOW + DAY)} serverOffsetMs={0} focusTitle />,
      );
      const title = screen.getByRole("heading", { name: "You're on a break" });
      expect(document.activeElement).toBe(title);
      expect(title).toHaveAttribute("tabindex", "-1");
      unmount();
      renderIntl(<States state="onBreak" breakUntil={iso(NOW + DAY)} serverOffsetMs={0} />);
      expect(document.activeElement).toBe(document.body);
      expect(screen.getByRole("heading", { name: "You're on a break" })).not.toHaveAttribute(
        "tabindex",
      );
    });

    it("runs on the live clock's 250 ms ticker, so it never lags a second", () => {
      const set = vi.spyOn(globalThis, "setInterval");
      renderIntl(<States state="onBreak" breakUntil={iso(NOW + DAY)} serverOffsetMs={0} />);
      expect(set).toHaveBeenCalledTimes(1);
      expect(set).toHaveBeenCalledWith(expect.any(Function), 250);
    });

    it("onEnded fires once when the break runs out, not before and not again", () => {
      const onEnded = vi.fn();
      renderIntl(
        <States
          state="onBreak"
          breakUntil={iso(NOW + 3_000)}
          serverOffsetMs={0}
          onEnded={onEnded}
        />,
      );
      act(() => vi.advanceTimersByTime(2_750));
      expect(onEnded).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(250));
      expect(onEnded).toHaveBeenCalledTimes(1);
      act(() => vi.advanceTimersByTime(5_000));
      expect(onEnded).toHaveBeenCalledTimes(1);
    });

    it("a break already over reports onEnded once, even under StrictMode's double effects", () => {
      const onEnded = vi.fn();
      // StrictMode at the root, as Next renders the app in development.
      renderIntl(
        <States
          state="onBreak"
          breakUntil={iso(NOW - 1_000)}
          serverOffsetMs={0}
          onEnded={onEnded}
        />,
        "en",
        { reactStrictMode: true },
      );
      expect(screen.getByRole("timer").textContent).toBe("0:00");
      expect(onEnded).toHaveBeenCalledTimes(1);
    });

    it("no end time (an exclusion without one, a bad date): the state without a countdown, no crash", () => {
      const { rerender } = renderIntl(
        <States state="onBreak" breakUntil={null} serverOffsetMs={0} />,
      );
      expect(screen.getByRole("heading", { name: "You're on a break" })).toBeInTheDocument();
      expect(screen.queryByRole("timer")).toBeNull();
      rerender(<States state="onBreak" breakUntil="not a date" serverOffsetMs={0} />);
      expect(screen.queryByRole("timer")).toBeNull();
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

    it("without a server clock: the end as a date and time in Addis, no timer and no ticker (F10a D2)", () => {
      // NOW + 1 day is Nov 22, 10:00 UTC = 1:00 PM in Addis.
      const { rerender } = renderIntl(
        <States state="onBreak" breakUntil={iso(NOW + DAY)} serverOffsetMs={null} />,
      );
      expect(screen.getByRole("heading", { name: "You're on a break" })).toBeInTheDocument();
      expect(screen.getByText("Your break ends Nov 22, 1:00 PM")).toBeInTheDocument();
      expect(screen.queryByRole("timer")).toBeNull();
      expect(vi.getTimerCount()).toBe(0);
      rerender(<States state="onBreak" breakUntil={null} serverOffsetMs={null} />);
      expect(screen.queryByText(/Your break ends/)).toBeNull();
    });

    it("an exclusion by DROP: the account is paused, its end or none (F10a D3, D4)", () => {
      const until = iso(NOW + DAY);
      const { rerender } = renderIntl(
        <States state="onBreak" excluded breakUntil={until} serverOffsetMs={null} />,
      );
      expect(screen.getByRole("heading", { name: "Your account is paused" })).toBeInTheDocument();
      expect(
        screen.getByText("You can't join or bid while your account is paused."),
      ).toBeInTheDocument();
      expect(screen.getByText("The pause ends Nov 22, 1:00 PM")).toBeInTheDocument();
      expect(screen.queryByText(/break/)).toBeNull();
      rerender(<States state="onBreak" excluded breakUntil={until} serverOffsetMs={0} />);
      expect(screen.getByRole("timer", { name: "Time left in the pause" }).textContent).toBe(
        "1 day · 0:00:00",
      );
      rerender(<States state="onBreak" excluded breakUntil={null} serverOffsetMs={null} />);
      expect(screen.getByRole("heading", { name: "Your account is paused" })).toBeInTheDocument();
      expect(screen.queryByText(/The pause ends/)).toBeNull();
      expect(screen.queryByRole("timer")).toBeNull();
    });

    it("without a server clock in Amharic: the end in Addis time, no timer", () => {
      renderIntl(
        <States state="onBreak" breakUntil={iso(NOW + DAY)} serverOffsetMs={null} />,
        "am",
      );
      expect(screen.getByText(/^እረፍትዎ .+ ያበቃል$/)).toBeInTheDocument();
      expect(screen.queryByRole("timer")).toBeNull();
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

  it("G4's Change amount and G7's Change phone number are indigo text actions, as the board draws them (F42)", () => {
    const g4 = renderIntl(
      <States
        state="paymentFailed"
        open
        onClose={() => {}}
        amountSantim={10000}
        onChangeAmount={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Change amount" })).toHaveClass("text-indigo");
    g4.unmount();
    renderIntl(
      <States
        state="unreachable"
        phoneMasked={null}
        onCallAgain={() => {}}
        onChangePhone={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Change phone number" })).toHaveClass("text-indigo");
  });

  describe("G7 couldn't reach you", () => {
    it("shows the user's own masked number it is given (the contract's phoneMaskedOwn form) and no other number (rule 9)", () => {
      const { container } = renderIntl(
        <States
          state="unreachable"
          phoneMasked="+251 9•• ••• 142"
          onCallAgain={() => {}}
          onChangePhone={() => {}}
        />,
      );
      expect(screen.getByText(/We tried calling/)).toHaveTextContent(
        "We tried calling +251 9•• ••• 142 twice. Check the number or ask us to call again.",
      );
      // Every digit on screen is the given string's: nothing adds or reveals a number.
      expect(digits(container.textContent)).toBe("2519142");
    });

    it.each([
      "+251 912 345 142",
      "+251-912-345-142",
      "0912345142",
      "912-345-142",
      "912345142",
      "9•• 345 142",
      "+251 ９１２ ３４５ １４２",
      "+251 9•• ••• •42",
    ])("%s, not the own form, is not shown at all (rule 9 guard; review SEC3)", (phoneMasked) => {
      const { container } = renderIntl(
        <States
          state="unreachable"
          phoneMasked={phoneMasked}
          onCallAgain={() => {}}
          onChangePhone={() => {}}
        />,
      );
      expect(digits(container.textContent)).toBe("");
      expect(container.textContent).not.toMatch(/\p{Nd}/u);
      expect(
        screen.getByText("We tried calling you twice. Check the number or ask us to call again."),
      ).toBeInTheDocument();
    });

    it.each([
      ["no number (null: none to mask, or deleted)", null],
      ["an empty string", ""],
    ])("%s reads the copy that names no number", (_label, phoneMasked) => {
      const { container } = renderIntl(
        <States
          state="unreachable"
          phoneMasked={phoneMasked}
          onCallAgain={() => {}}
          onChangePhone={() => {}}
        />,
      );
      expect(
        screen.getByText("We tried calling you twice. Check the number or ask us to call again."),
      ).toBeInTheDocument();
      expect(container.textContent).not.toContain("calling  twice");
    });

    it("keeps the number on one line (no-break spaces), in Amharic too", () => {
      renderIntl(
        <States
          state="unreachable"
          phoneMasked="+251 9•• ••• 107"
          onCallAgain={() => {}}
          onChangePhone={() => {}}
        />,
        "am",
      );
      const body = screen.getByText(/ሁለት ጊዜ ደውለናል/);
      expect(body.textContent).toContain("+251\u00a09••\u00a0•••\u00a0107");
      expect(body.textContent).not.toMatch(/9•• /);
      expect(digits(body.textContent)).toBe("2519107");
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
      expect(screen.getByRole("button", { name: "Call me again Please wait…" })).toHaveAttribute(
        "aria-busy",
        "true",
      );
      fireEvent.click(screen.getByRole("button", { name: "Change phone number" }));
      expect(onChangePhone).toHaveBeenCalledTimes(1);
    });
  });
});

const noop = () => {};
const HOUR = 3_600_000;

/** A break ending `ms` from when the state opens (fixed for its life, so the countdown runs). */
function OnBreak({
  ms,
  clock = true,
  excluded = false,
}: {
  ms: number | null;
  clock?: boolean;
  excluded?: boolean;
}) {
  const [until] = useState(() => (ms === null ? null : new Date(Date.now() + ms).toISOString()));
  return (
    <States
      state="onBreak"
      breakUntil={until}
      serverOffsetMs={clock ? 0 : null}
      excluded={excluded}
      onLimits={noop}
    />
  );
}

/** G4 is a sheet over the page: ETB 100 (10000 santim) that telebirr didn't confirm. */
function PaymentFailed({
  retryBusy = false,
  noRetry = false,
}: {
  retryBusy?: boolean;
  noRetry?: boolean;
}) {
  const [open, setOpen] = useState(true);
  return (
    <States
      state="paymentFailed"
      open={open}
      onClose={() => setOpen(false)}
      amountSantim={10000}
      onRetry={noRetry ? undefined : noop}
      retryBusy={retryBusy}
      onChangeAmount={noop}
    />
  );
}

/** G2 once drop alerts are on (F04a): no alerts button, a body that doesn't ask for them, the status line in its place. */
function G2AlertsOn() {
  const t = useT("drops");
  return <States state="empty" note={t("endSub")} onPractice={noop} />;
}

/** A state with exactly this many buttons, none of them busy. */
function buttons(page: HTMLElement, count: number) {
  expect(page.querySelectorAll("section button")).toHaveLength(count);
  expect(page.querySelector("section button[aria-busy]")).toBeNull();
}

describe("States' states (were stories, F38)", () => {
  itRendersEachState([
    {
      name: "G1Loading",
      render: () => <States state="loading" />,
      check: (page) => {
        expect(page.querySelector('[aria-busy="true"] [data-skeleton]')).not.toBeNull();
        expect(page.querySelector('[role="status"]')?.textContent).toBe("");
      },
      noText: true,
    },
    {
      name: "G1Slow",
      render: () => <States state="loading" count={1} slow />,
      check: (page) => expect(page.querySelector('[role="status"]')?.textContent).not.toBe(""),
    },
    {
      name: "G2Empty",
      render: () => <States state="empty" onAlerts={noop} onPractice={noop} />,
      check: (page) => buttons(page, 2),
    },
    {
      name: "G2AlertsOn",
      render: () => <G2AlertsOn />,
      check: (page) => {
        buttons(page, 1);
        expect(page.querySelector('[role="status"]')?.textContent).not.toBe("");
      },
    },
    {
      name: "G3Offline",
      render: () => <States state="offline" onRetry={noop} />,
      check: (page) => buttons(page, 1),
    },
    {
      name: "G4PaymentFailed",
      render: () => <PaymentFailed />,
      check: (page) => {
        // The retry button itself carries the amount (not just the row above it).
        expect(page.querySelector("dialog[open] button")?.textContent).toMatch(/^\S.* · ETB 100$/);
        expect(page.querySelector("dialog [aria-busy]")).toBeNull();
      },
    },
    {
      name: "G4Retrying",
      render: () => <PaymentFailed retryBusy />,
      check: (page) =>
        expect(page.querySelector('dialog[open] button[aria-busy="true"]')).not.toBeNull(),
    },
    {
      // The live room's final phase (F06c review M1): only "Change amount", no priced retry, in either language.
      name: "G4NoRetry",
      render: () => <PaymentFailed noRetry />,
      check: (page) => {
        expect(page.querySelectorAll("dialog[open] button")).toHaveLength(1);
        expect(page.querySelector("dialog[open] button")?.textContent).not.toMatch(/ETB/);
      },
    },
    {
      name: "G5JoinClosed",
      render: () => <States state="joinClosed" onWatch={noop} onUpcoming={noop} />,
      check: (page) => buttons(page, 2),
    },
    {
      // The last day of a 24 h break. Under a day: the clock only.
      name: "G6OnBreak",
      render: () => <OnBreak ms={5 * HOUR + 14 * 60_000} />,
      check: (page) =>
        expect(page.querySelector('[role="timer"]')?.textContent).toMatch(/^\d+:\d\d:\d\d$/),
    },
    {
      // A 7-day break, just started. Days: "6 days · 23:59:59".
      name: "G6OnBreakDays",
      render: () => <OnBreak ms={7 * DAY - 1_000} />,
      check: (page) =>
        expect(page.querySelector('[role="timer"]')?.textContent).toMatch(/^6 \S+ · 23:59:5\d$/),
    },
    {
      // Without a server clock (every screen but the live room, F10a D2): the end as a date and time in Addis.
      name: "G6OnBreakDate",
      render: () => <OnBreak ms={7 * DAY} clock={false} />,
    },
    {
      // `EXCLUDED`: a pause set by DROP's operations, with its end (`/me.excludedUntil`).
      name: "G6Excluded",
      render: () => <OnBreak ms={30 * DAY} clock={false} excluded />,
    },
    {
      // `EXCLUDED` without an end time: no end line.
      name: "G6ExcludedNoEnd",
      render: () => <OnBreak ms={null} excluded />,
    },
    {
      // The user's own masked number (rule 9: never a full one here).
      name: "G7Unreachable",
      render: () => (
        <States
          state="unreachable"
          phoneMasked="+251 9•• ••• 142"
          onCallAgain={noop}
          onChangePhone={noop}
        />
      ),
      check: (page) => expect(page.textContent?.replace(/\D/g, "")).toBe("2519142"),
    },
  ]);
});
